// Internal server action. Account must be authenticated.
export const checklist=Object.freeze(['agreed_tasks','final_inspection','equipment_tidied','property_secured']);
export async function completeCleaning(db,account,bookingId,checks){
 if(account?.approved!==1||account.role!=='cleaner')throw new Error('Forbidden');
 if(!checks||!checklist.every(k=>checks[k]===true))throw new Error('Complete all checklist items');
 const now=Math.floor(Date.now()/1000);
 const result=await db.batch([
 db.prepare("UPDATE bookings SET status='completed',checklist_completed=1 WHERE id=? AND cleaner_id=? AND status='accepted' AND starts_at+duration_minutes*60<=?").bind(bookingId,account.id,now),
 db.prepare("INSERT INTO payments(booking_id,amount_pence) SELECT id,customer_amount_pence FROM bookings WHERE id=? AND cleaner_id=? AND status='completed' AND checklist_completed=1 ON CONFLICT(booking_id) DO NOTHING").bind(bookingId,account.id),
 db.prepare("INSERT INTO email_outbox(id,booking_id,kind) SELECT ?,b.id,'payment_request' FROM bookings b JOIN payments p ON p.booking_id=b.id WHERE b.id=? AND b.cleaner_id=? AND b.status='completed' AND p.status='pending' ON CONFLICT(booking_id,kind) DO NOTHING").bind(crypto.randomUUID(),bookingId,account.id)
 ]);
 if(result[0].meta.changes!==1)throw new Error('Completion unavailable or already recorded');
 return {status:'completed'};
}
// The outbox worker must create Stripe Checkout using the stored GBP amount,
// then send the payment request. Never return customer amounts to cleaners.

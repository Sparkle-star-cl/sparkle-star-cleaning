// Internal actions: account must be obtained from authenticatedAccount.
// Review deadline is measured from a recorded completion timestamp, not appointment start.
export async function submitRating(db,account,bookingId,stars,feedback=''){
 if(account?.approved!==1||!['customer','cleaner'].includes(account.role))throw new Error('Forbidden');
 if(!Number.isInteger(stars)||stars<1||stars>5||typeof feedback!=='string'||feedback.length>2000)throw new Error('Invalid rating');
 const result=await db.prepare("INSERT INTO ratings(booking_id,author_id,stars,feedback) SELECT id,?,?,? FROM bookings WHERE id=? AND status='completed' AND cleaner_id IS NOT NULL AND ((?='customer' AND customer_id=?) OR (?='cleaner' AND cleaner_id=?)) ON CONFLICT(booking_id,author_id) DO NOTHING").bind(account.id,stars,feedback.trim(),bookingId,account.role,account.id,account.role,account.id).run();
 if(result.meta.changes!==1)throw new Error('Rating unavailable or already submitted');
}
export async function listRatings(db,account,bookingId){
 if(account?.approved!==1||!['customer','cleaner','admin'].includes(account.role))throw new Error('Forbidden');
 const b=await db.prepare("SELECT customer_id,cleaner_id FROM bookings WHERE id=? AND status='completed'").bind(bookingId).first();
 if(!b||!(account.role==='admin'||(account.role==='customer'&&b.customer_id===account.id)||(account.role==='cleaner'&&b.cleaner_id===account.id)))throw new Error('Forbidden');
 const rows=(await db.prepare("SELECT author_id,stars,feedback,created_at FROM ratings WHERE booking_id=? AND author_id IN (?,?)").bind(bookingId,b.customer_id,b.cleaner_id).all()).results;
 return rows.filter(r=>account.role==='admin'||r.author_id===account.id||rows.length===2).map(r=>({author_role:r.author_id===b.customer_id?'customer':'cleaner',stars:r.stars,feedback:r.feedback,created_at:r.created_at}));
}
// Until completion timestamps and review deadlines are added, peer feedback
// is released only after both parties submit. Admin moderation UI is separate.

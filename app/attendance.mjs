// Internal helpers. account must be authenticated by the server.
const now=()=>Math.floor(Date.now()/1000);
const validTime=t=>Number.isSafeInteger(t)&&t>0&&t<=now()+120;
export async function recordAttendance(db,account,bookingId,event){
 if(account?.role!=='cleaner'||!account.approved||!['in','out'].includes(event.kind)||!['online','offline'].includes(event.source)||!validTime(event.recordedAt))throw new Error('Invalid attendance');
 const received=now();
 // Device time and location are untrusted; never label them verified here.
 const result=await db.prepare("INSERT INTO attendance_events(id,booking_id,cleaner_id,kind,recorded_at,received_at,source,location_status) SELECT ?,id,cleaner_id,?,?,?,?, 'unverified' FROM bookings WHERE id=? AND cleaner_id=? AND status IN ('accepted','completed') AND ? >= starts_at-86400 AND (?='in' OR EXISTS(SELECT 1 FROM attendance_events e WHERE e.booking_id=bookings.id AND e.kind='in' AND e.recorded_at<=?)) ON CONFLICT(booking_id,kind) DO NOTHING").bind(crypto.randomUUID(),event.kind,event.recordedAt,received,event.source,bookingId,account.id,event.recordedAt,event.kind,event.recordedAt).run();
 return {recorded:result.meta.changes===1};
}
export async function requestCorrection(db,account,bookingId,start,end,reason){
 if(account?.role!=='cleaner'||!account.approved||!validTime(start)||!validTime(end)||end<=start||typeof reason!=='string'||!reason.trim()||reason.length>500)throw new Error('Invalid correction');
 const id=crypto.randomUUID();
 const r=await db.prepare("INSERT INTO attendance_corrections(id,booking_id,cleaner_id,proposed_start,proposed_end,reason,created_at) SELECT ?,id,cleaner_id,?,?,?,? FROM bookings WHERE id=? AND cleaner_id=? AND status IN ('accepted','completed') AND ?>=starts_at-86400").bind(id,start,end,reason.trim(),now(),bookingId,account.id,start).run();
 if(r.meta.changes!==1)throw new Error('Booking unavailable');
 return id;
}
export async function decideCorrection(db,account,id,confirm){
 if(account?.role!=='customer'||!account.approved||typeof confirm!=='boolean')throw new Error('Invalid decision');
 const r=await db.prepare("UPDATE attendance_corrections SET status=?,decided_at=? WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM bookings b WHERE b.id=attendance_corrections.booking_id AND b.customer_id=?)").bind(confirm?'confirmed':'disputed',now(),id,account.id).run();
 return r.meta.changes===1;
}
// Confirmed corrections are separate evidence; do not overwrite original events,
// change agreed prices, or trigger payment automatically. Admin review and
// offline browser queue, GPS comparison, notifications and routes remain required.

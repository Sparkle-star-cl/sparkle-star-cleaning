import {slots,quotePence} from './booking.mjs';
function requireRole(account,role){if(account?.role!==role||account.approved!==1)throw new Error('Forbidden');}
function londonParts(epoch){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(epoch*1000));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return [p.year+'-'+p.month+'-'+p.day,p.hour+':'+p.minute];
}
export async function requestBooking(db,account,{service,startsAt,minutes}){
 requireRole(account,'customer');
 if(!Number.isSafeInteger(startsAt)||startsAt%60||startsAt<=Date.now()/1000)throw new Error('Invalid start');
 const [date,time]=londonParts(startsAt);
 if(!slots(date,minutes).includes(time))throw new Error('Outside opening hours');
 const id=crypto.randomUUID();
 const standard=quotePence(service,minutes,false);
 const intro=service==='regular'?quotePence(service,minutes,true):standard;
 // One statement checks prior non-cancelled regular bookings and sets price.
 await db.prepare("INSERT INTO bookings(id,customer_id,service,starts_at,duration_minutes,customer_amount_pence) SELECT ?,?,?,?,?,CASE WHEN ?='regular' AND NOT EXISTS(SELECT 1 FROM bookings WHERE customer_id=? AND service='regular' AND status!='cancelled') THEN ? ELSE ? END").bind(id,account.id,service,startsAt,minutes,service,account.id,intro,standard).run();
 return {id,status:'requested'};
}
export async function assignCleaner(db,account,bookingId,cleanerId,ratePence){
 requireRole(account,'admin');
 if(!Number.isSafeInteger(ratePence)||ratePence<=0)throw new Error('Invalid rate');
 const result=await db.prepare("UPDATE bookings AS b SET cleaner_id=?,cleaner_rate_pence=?,status='assigned' WHERE b.id=? AND b.status='requested' AND b.starts_at>? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND role='cleaner' AND approved=1) AND NOT EXISTS(SELECT 1 FROM bookings x WHERE x.cleaner_id=? AND x.status IN ('assigned','accepted','completed') AND x.starts_at < b.starts_at+b.duration_minutes*60 AND b.starts_at < x.starts_at+x.duration_minutes*60)").bind(cleanerId,ratePence,bookingId,Math.floor(Date.now()/1000),cleanerId,cleanerId).run();
 if(result.meta.changes!==1)throw new Error('Assignment unavailable');
}
export async function respondToAssignment(db,account,bookingId,accept){
 requireRole(account,'cleaner');
 if(typeof accept!=='boolean')throw new Error('Invalid response');
 const result=await db.prepare(accept?"UPDATE bookings SET status='accepted' WHERE id=? AND cleaner_id=? AND status='assigned' AND starts_at>?":"UPDATE bookings SET status='requested',cleaner_id=NULL,cleaner_rate_pence=NULL WHERE id=? AND cleaner_id=? AND status='assigned' AND starts_at>?").bind(bookingId,account.id,Math.floor(Date.now()/1000)).run();
 if(result.meta.changes!==1)throw new Error('Assignment unavailable');
}
// End-of-tenancy manual quotes and cleaner availability calendars require separate workflows.

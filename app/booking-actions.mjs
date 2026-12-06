import {slots} from './booking.mjs';
function requireRole(account,role){if(account?.role!==role||account.approved!==1)throw new Error('Forbidden');}
function londonParts(epoch){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(epoch*1000));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return [p.year+'-'+p.month+'-'+p.day,p.hour+':'+p.minute];
}
export async function requestBooking(db,account,{service,startsAt,minutes,expectedAmountPence,promotionCode=null}){
 requireRole(account,'customer');
 if(!Number.isSafeInteger(startsAt)||startsAt%60||startsAt<=Date.now()/1000)throw new Error('Invalid start');
 const [date,time]=londonParts(startsAt);
 if(!slots(date,minutes).includes(time))throw new Error('Outside opening hours');
 const id=crypto.randomUUID();
 if(!['regular','one-off','deep'].includes(service))throw new Error('Manual quote required');
 if(!Number.isSafeInteger(expectedAmountPence)||expectedAmountPence<1)throw new Error('Confirmed quote required');
 if(promotionCode!==null&&(typeof promotionCode!=='string'||! /^[A-Za-z0-9_-]{1,40}$/.test(promotionCode)))throw new Error('Invalid promotion code');
 const t=Math.floor(Date.now()/1000);
 if(promotionCode!==null){
 // D1 batch is transactional. The redemption insert selects only the newly
 // inserted booking; any constraint failure rolls back both statements.
 const eligible=`SELECT p.id,p.kind,p.value FROM promotions p WHERE p.code=? COLLATE NOCASE AND p.enabled=1 AND p.starts_at<=? AND p.ends_at>? AND p.service IN ('all',?) AND (p.redemption_limit IS NULL OR (SELECT COUNT(*) FROM promotion_redemptions r WHERE r.promotion_id=p.id)<p.redemption_limit)`;
 const base=`SELECT CAST((amount_pence*?+30)/60 AS INTEGER) AS amount FROM price_versions WHERE service=? AND effective_at<=? ORDER BY effective_at DESC LIMIT 1`;
 const calc=`WITH promo AS (${eligible}), base AS (${base}), priced AS (SELECT promo.id,base.amount,MIN(base.amount,CASE WHEN promo.kind='percent' THEN CAST((base.amount*promo.value+50)/100 AS INTEGER) ELSE promo.value END) AS discount FROM promo CROSS JOIN base)`;
 const args=[promotionCode,t,t,service,minutes,service,t];
 const results=await db.batch([
 db.prepare(calc+` INSERT INTO bookings(id,customer_id,service,starts_at,duration_minutes,customer_amount_pence) SELECT ?,?,?,?,?,amount-discount FROM priced WHERE amount-discount=? AND amount-discount>0 AND (?!='regular' OR EXISTS(SELECT 1 FROM bookings WHERE customer_id=? AND service='regular' AND status!='cancelled'))`).bind(...args,id,account.id,service,startsAt,minutes,expectedAmountPence,service,account.id),
 db.prepare(`INSERT INTO promotion_redemptions(booking_id,promotion_id,discount_pence) SELECT b.id,p.id,CAST((v.amount_pence*b.duration_minutes+30)/60 AS INTEGER)-b.customer_amount_pence FROM bookings b JOIN promotions p ON p.code=? COLLATE NOCASE JOIN price_versions v ON v.id=(SELECT id FROM price_versions WHERE service=b.service AND effective_at<=? ORDER BY effective_at DESC LIMIT 1) WHERE b.id=?`).bind(promotionCode,t,id)
 ]);
 if(results[0].meta.changes!==1||results[1].meta.changes!==1)throw new Error('Promotion unavailable or quote changed; refresh and confirm');
 return {id,status:'requested',amountPence:expectedAmountPence};
 }
 // Resolve the active price and introductory eligibility in the same statement
 // that stores the booking. Reject stale quotes instead of silently repricing.
 const result=await db.prepare(`INSERT INTO bookings(id,customer_id,service,starts_at,duration_minutes,customer_amount_pence)
 SELECT ?,?,?,?,?,CAST((p.amount_pence*?+30)/60 AS INTEGER)
 FROM price_versions p
 WHERE p.service=CASE WHEN ?='regular' AND NOT EXISTS(SELECT 1 FROM bookings WHERE customer_id=? AND service='regular' AND status!='cancelled') THEN 'regular-intro' ELSE ? END
 AND p.effective_at<=?
 AND NOT EXISTS(SELECT 1 FROM price_versions x WHERE x.service=p.service AND x.effective_at<=? AND x.effective_at>p.effective_at)
 AND CAST((p.amount_pence*?+30)/60 AS INTEGER)=?`).bind(id,account.id,service,startsAt,minutes,minutes,service,account.id,service,t,t,minutes,expectedAmountPence).run();
 if(result.meta.changes!==1)throw new Error('Quote changed or unavailable; refresh and confirm');
 return {id,status:'requested',amountPence:expectedAmountPence};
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

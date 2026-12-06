// Internal helpers; account must come from authenticated server context.
const now=()=>Math.floor(Date.now()/1000);
export async function reportIncident(db,account,bookingId,category,description){
 if(!account?.approved||!['customer','cleaner'].includes(account.role)||typeof category!=='string'||!category.trim()||category.length>100||typeof description!=='string'||!description.trim()||description.length>4000)throw new Error('Invalid report');
 const id=crypto.randomUUID();
 const r=await db.prepare("INSERT INTO safety_cases(id,reporter_id,subject_id,booking_id,category,description,created_at) SELECT ?,?,CASE WHEN customer_id=? THEN cleaner_id ELSE customer_id END,id,?,?,? FROM bookings WHERE id=? AND cleaner_id IS NOT NULL AND (customer_id=? OR cleaner_id=?)").bind(id,account.id,account.id,category.trim(),description.trim(),now(),bookingId,account.id,account.id).run();
 if(r.meta.changes!==1)throw new Error('Booking unavailable');
 return id;
}
export async function restrictAccount(db,admin,subjectId,state,reason){
 if(admin?.role!=='admin'||!admin.approved||!['suspended','banned'].includes(state)||typeof reason!=='string'||!reason.trim()||reason.length>2000)throw new Error('Invalid action');
 const subject=await db.prepare("SELECT id FROM accounts WHERE id=? AND role IN ('customer','cleaner')").bind(subjectId).first();
 if(!subject)throw new Error('Account unavailable');
 const t=now();
 await db.batch([
 db.prepare("INSERT INTO account_restrictions(account_id,state,reason,imposed_by,imposed_at) VALUES(?,?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET state=excluded.state,reason=excluded.reason,imposed_by=excluded.imposed_by,imposed_at=excluded.imposed_at,expires_at=NULL").bind(subjectId,state,reason.trim(),admin.id,t),
 db.prepare("INSERT INTO safety_actions(id,subject_id,admin_id,action,reason,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),subjectId,admin.id,state==='banned'?'ban':'suspend',reason.trim(),t)
 ]);
}
export async function assertBookingAllowed(db,accountId){
 const restriction=await db.prepare("SELECT state FROM account_restrictions WHERE account_id=? AND (expires_at IS NULL OR expires_at>?)").bind(accountId,now()).first();
 if(restriction)throw new Error('Booking access restricted');
}
// Must be wired into all marketplace mutation routes and atomic booking checks.
// Preserve access to outstanding payments, support and lawful data requests.
// Replacement, blocking, reinstatement, deletion review and notifications remain to implement.

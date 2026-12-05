// Internal server actions; account must be obtained from authenticatedAccount.
function admin(account){if(account?.role!=='admin'||account.approved!==1)throw new Error('Forbidden');}
export async function overview(db,account){
 admin(account);
 const results=await db.batch([
 db.prepare("SELECT role,approved,COUNT(*) AS total FROM accounts GROUP BY role,approved"),
 db.prepare("SELECT status,COUNT(*) AS total FROM bookings GROUP BY status"),
 db.prepare("SELECT status,COUNT(*) AS total,COALESCE(SUM(amount_pence),0) AS amount_pence FROM payments GROUP BY status"),
 db.prepare("SELECT COALESCE(SUM(cleaner_rate_pence*duration_minutes/60),0) AS accrued_cleaner_pence FROM bookings WHERE status='completed'"),
 db.prepare("SELECT b.id,b.service,b.starts_at,b.duration_minutes,b.status,b.customer_amount_pence,b.cleaner_rate_pence,c.email AS customer_email,k.email AS cleaner_email FROM bookings b JOIN accounts c ON c.id=b.customer_id LEFT JOIN accounts k ON k.id=b.cleaner_id ORDER BY b.starts_at DESC LIMIT 50"),
 db.prepare("SELECT id,email,created_at FROM accounts WHERE role='cleaner' AND approved=0 ORDER BY created_at LIMIT 100")
 ]);
 return Object.fromEntries(['accounts','bookings','payments','cleanerEarnings','recentBookings','pendingCleaners'].map((k,i)=>[k,results[i].results]));
}
export async function approveCleaner(db,account,cleanerId){
 admin(account);
 const r=await db.prepare("UPDATE accounts SET approved=1 WHERE id=? AND role='cleaner' AND approved=0").bind(cleanerId).run();
 if(r.meta.changes!==1)throw new Error('Cleaner not awaiting approval');
}
// HTTP routing must enforce authenticated sessions, same-origin mutations,
// administrator audit logging and pagination before production use.
// Accrued cleaner earnings are not a record of actual payroll disbursements.

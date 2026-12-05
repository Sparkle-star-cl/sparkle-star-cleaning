// Internal server actions; account must come from authenticatedAccount.
function access(account){if(account?.approved!==1||!['customer','cleaner','admin'].includes(account.role))throw new Error('Forbidden');}
const scope="( ?='admin' OR (?='customer' AND b.customer_id=?) OR (?='cleaner' AND b.cleaner_id=? AND b.status IN ('accepted','completed')) )";
const args=a=>[a.role,a.role,a.id,a.role,a.id];
export async function listMessages(db,account,bookingId,before=null){
 access(account);
 const booking=await db.prepare("SELECT b.id FROM bookings b WHERE b.id=? AND "+scope).bind(bookingId,...args(account)).first();
 if(!booking)throw new Error('Forbidden');
 return (await db.prepare("SELECT m.id,m.body,m.created_at,a.role AS sender_role,CASE WHEN m.sender_id=? THEN 1 ELSE 0 END AS is_mine FROM messages m JOIN accounts a ON a.id=m.sender_id JOIN bookings b ON b.id=m.booking_id WHERE b.id=? AND "+scope+" AND (? IS NULL OR m.created_at<?) ORDER BY m.created_at DESC,m.id DESC LIMIT 100").bind(account.id,bookingId,...args(account),before,before).all()).results;
}
export async function sendMessage(db,account,bookingId,body){
 access(account);
 if(typeof body!=='string'||!body.trim()||body.trim().length>4000)throw new Error('Invalid message');
 const id=crypto.randomUUID();
 const result=await db.prepare("INSERT INTO messages(id,booking_id,sender_id,body) SELECT ?,b.id,?,? FROM bookings b WHERE b.id=? AND b.status IN ('accepted','completed') AND b.cleaner_id IS NOT NULL AND "+scope).bind(id,account.id,body.trim(),bookingId,...args(account)).run();
 if(result.meta.changes!==1)throw new Error('Messaging unavailable');
 return {id};
}
// Render message bodies as plain text, never HTML. HTTP routes must enforce
// authentication, same-origin mutations, rate limits and retention policy.

// Server-side helpers only. Session issuance and identity verification are separate.
export async function authenticatedAccount(request,db){
 const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ssc_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
 if(!token)return null;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 return await db.prepare('SELECT a.id,a.role,a.approved FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>? AND a.approved=1').bind(hash,Math.floor(Date.now()/1000)).first();
}
export async function bookingForAccount(db,account,id){
 if(!account||account.approved!==1)return null;
 if(account.role==='cleaner')return db.prepare('SELECT id,service,starts_at,duration_minutes,status,checklist_completed,cleaner_rate_pence,cleaner_rate_pence*duration_minutes/60 AS earnings_pence FROM bookings WHERE id=? AND cleaner_id=?').bind(id,account.id).first();
 if(account.role==='customer')return db.prepare('SELECT id,service,starts_at,duration_minutes,status,customer_amount_pence FROM bookings WHERE id=? AND customer_id=?').bind(id,account.id).first();
 if(account.role==='admin')return db.prepare('SELECT * FROM bookings WHERE id=?').bind(id).first();
 return null;
}
export function sameOriginMutation(request){
 const origin=request.headers.get('Origin');
 return Boolean(origin && origin===new URL(request.url).origin);
}

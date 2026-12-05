// Internal helpers only. Never expose verifiedIdentity as client-controlled input.
// A trusted identity provider must verify email ownership before calling these.
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async token=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
export async function registerVerified(db,verifiedIdentity,requestedRole){
 if(verifiedIdentity?.email_verified!==true||typeof verifiedIdentity.email!=='string')throw new Error('Verified email required');
 if(!['customer','cleaner'].includes(requestedRole))throw new Error('Invalid registration role');
 const email=verifiedIdentity.email.trim().toLowerCase();
 if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))throw new Error('Invalid email');
 await db.prepare('INSERT INTO accounts(id,email,role,approved) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING').bind(crypto.randomUUID(),email,requestedRole,requestedRole==='customer'?1:0).run();
 return db.prepare('SELECT id,role,approved FROM accounts WHERE email=?').bind(email).first();
}
export async function issueSession(db,accountId){
 const account=await db.prepare('SELECT id FROM accounts WHERE id=? AND approved=1').bind(accountId).first();
 if(!account)throw new Error('Account not approved');
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 const token=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const ttl=86400;
 await db.prepare('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES(?,?,?)').bind(await hash(token),account.id,Math.floor(Date.now()/1000)+ttl).run();
 return '__Host-ssc_session='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+ttl;
}
export async function revokeSession(db,request){
 const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ssc_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
 if(token)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(token)).run();
 return '__Host-ssc_session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
}

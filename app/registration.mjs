// Internal helpers; call only with a server-authenticated account.
export async function saveRegistration(db, account, input, policy) {
 if (!account?.id || !['customer','cleaner'].includes(account.role)) throw new Error('Invalid account');
 if (!policy?.termsVersion || !policy?.privacyVersion || input.acceptTerms !== true || input.termsVersion !== policy.termsVersion || input.privacyVersion !== policy.privacyVersion) throw new Error('Current terms and privacy acknowledgement required');
 const field=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new Error('Invalid profile field');return v.trim();};
 const first=field(input.firstName,100),last=field(input.lastName,100),phone=field(input.phone,30),area=field(input.serviceArea,150);
 if(!/^\+?[0-9 ()-]{7,30}$/.test(phone))throw new Error('Invalid phone');
 const experience=account.role==='cleaner'?field(input.experience,100):null;
 const bio=account.role==='cleaner'?field(input.biography,2000):null;
 const now=Math.floor(Date.now()/1000);
 await db.batch([
 db.prepare('INSERT INTO registration_profiles(account_id,first_name,last_name,phone,service_area,experience,biography,terms_version,privacy_version,accepted_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET first_name=excluded.first_name,last_name=excluded.last_name,phone=excluded.phone,service_area=excluded.service_area,experience=excluded.experience,biography=excluded.biography,terms_version=excluded.terms_version,privacy_version=excluded.privacy_version,accepted_at=excluded.accepted_at').bind(account.id,first,last,phone,area,experience,bio,policy.termsVersion,policy.privacyVersion,now),
 db.prepare("INSERT INTO identity_checks(account_id,status,updated_at) VALUES(?,'pending',?) ON CONFLICT(account_id) DO NOTHING").bind(account.id,now)
 ]);
}
export async function registrationStatus(db,accountId){
 return db.prepare("SELECT a.role,a.approved,CASE WHEN p.account_id IS NULL THEN 0 ELSE 1 END AS profile_complete,COALESCE(i.status,'pending') AS identity_status FROM accounts a LEFT JOIN registration_profiles p ON p.account_id=a.id LEFT JOIN identity_checks i ON i.account_id=a.id WHERE a.id=?").bind(accountId).first();
}
export async function requireVerifiedParticipant(db,accountId){
 const s=await registrationStatus(db,accountId);
 if(!s||!['customer','cleaner'].includes(s.role)||!s.approved||!s.profile_complete||s.identity_status!=='verified')throw new Error('Registration and identity verification required');
 return s;
}
// Eligibility helper must be wired into every marketplace mutation before launch.
// Stripe payout readiness is an additional cleaner-specific gate.

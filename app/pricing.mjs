const services=['regular-intro','regular','one-off','deep','tenancy'];
const now=()=>Math.floor(Date.now()/1000);
function admin(a){if(a?.role!=='admin'||a.approved!==1)throw new Error('Forbidden');}
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export async function currentPrices(db,at=now()){
 return (await db.prepare("SELECT p.service,p.amount_pence,p.id,p.effective_at FROM price_versions p WHERE p.effective_at<=? AND NOT EXISTS(SELECT 1 FROM price_versions x WHERE x.service=p.service AND x.effective_at<=? AND x.effective_at>p.effective_at) ORDER BY p.service").bind(at,at).all()).results;
}
export async function setPrice(db,a,service,amount,effectiveAt){
 admin(a);const t=now();
 if(!services.includes(service)||!integer(amount,1,10000000)||!integer(effectiveAt,t,t+31536000))throw new Error('Invalid price');
 const id=crypto.randomUUID();
 await db.batch([db.prepare('INSERT INTO price_versions(id,service,amount_pence,effective_at,admin_id,created_at) VALUES(?,?,?,?,?,?)').bind(id,service,amount,effectiveAt,a.id,t),db.prepare("INSERT INTO pricing_audit VALUES(?,?,'set_price',?,?)").bind(crypto.randomUUID(),a.id,id,t)]);
 return id;
}
export async function createPromotion(db,a,p){
 admin(a);const t=now();
 if(typeof p.name!=='string'||!p.name.trim()||p.name.length>120||!['all','regular','one-off','deep','tenancy'].includes(p.service)||!['percent','fixed'].includes(p.kind)||!integer(p.value,1,p.kind==='percent'?100:10000000)||!integer(p.startsAt,t,t+31536000)||!integer(p.endsAt,p.startsAt+1,p.startsAt+31536000)||!(p.limit==null||integer(p.limit,1,1000000))||!(p.code==null||typeof p.code==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(p.code)))throw new Error('Invalid promotion');
 const id=crypto.randomUUID();
 await db.batch([db.prepare('INSERT INTO promotions(id,name,code,service,kind,value,starts_at,ends_at,redemption_limit,admin_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,p.name.trim(),p.code??null,p.service,p.kind,p.value,p.startsAt,p.endsAt,p.limit??null,a.id,t),db.prepare("INSERT INTO pricing_audit VALUES(?,?,'create_promotion',?,?)").bind(crypto.randomUUID(),a.id,id,t)]);
 return id;
}
export async function setPromotionEnabled(db,a,id,enabled){
 admin(a);if(typeof enabled!=='boolean')throw new Error('Invalid state');
 await db.batch([db.prepare('UPDATE promotions SET enabled=? WHERE id=?').bind(Number(enabled),id),db.prepare("INSERT INTO pricing_audit SELECT ?,?,?,id,? FROM promotions WHERE id=?").bind(crypto.randomUUID(),a.id,enabled?'enable_promotion':'pause_promotion',now(),id)]);
}
export function discountQuote(base,promotion,firstRegular=false){
 if(!integer(base,0,100000000))throw new Error('Invalid base');
 if(!promotion||firstRegular)return {total:base,discount:0};
 if(!['percent','fixed'].includes(promotion.kind)||!integer(promotion.value,1,promotion.kind==='percent'?100:10000000))throw new Error('Invalid promotion');
 const discount=Math.min(base,promotion.kind==='percent'?Math.round(base*promotion.value/100):promotion.value);
 return {total:base-discount,discount};
}
// Redemption and booking price snapshots must be committed atomically before checkout.
// No promotion changes cleaner earnings. HTTP routes and dashboard remain separate.

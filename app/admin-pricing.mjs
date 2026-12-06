import {currentPrices,setPrice,createPromotion,setPromotionEnabled} from './pricing.mjs';
import {sameOriginMutation} from './access.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={'regular-intro':'First regular clean',regular:'Regular cleaning','one-off':'One-off cleaning',deep:'Deep cleaning',tenancy:'End of tenancy'};
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'};
const money=n=>(n/100).toFixed(2);
function pence(v){if(typeof v!=='string'||!/^\d{1,6}(\.\d{1,2})?$/.test(v))throw Error('Invalid amount');return Math.round(Number(v)*100);}
function epoch(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))throw Error('Invalid UTC date');const t=Date.parse(v+'Z')/1000;if(!Number.isSafeInteger(t))throw Error('Invalid date');return t;}
export async function adminPricing(request,db,account){
 if(account?.role!=='admin'||account.approved!==1)return new Response('Forbidden',{status:403,headers});
 if(request.method==='POST'){
 if(!sameOriginMutation(request))return new Response('Forbidden',{status:403,headers});
 if(!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return new Response('Invalid form',{status:415,headers});
 const reader=request.body?.getReader();let size=0;const chunks=[];if(!reader)return new Response('Invalid form',{status:400,headers});
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return new Response('Form too large',{status:413,headers});}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 const f=new URLSearchParams(new TextDecoder().decode(bytes));
 try{
 if(f.get('action')==='price')await setPrice(db,account,f.get('service'),pence(f.get('amount')),f.get('effective')?epoch(f.get('effective')):Math.floor(Date.now()/1000)+2);
 else if(f.get('action')==='promotion')await createPromotion(db,account,{name:f.get('name'),code:f.get('code'),service:f.get('service'),kind:f.get('kind'),value:f.get('kind')==='fixed'?pence(f.get('value')):Number(f.get('value')),startsAt:epoch(f.get('start')),endsAt:epoch(f.get('end')),limit:f.get('limit')?Number(f.get('limit')):null});
 else if(f.get('action')==='toggle'&&['0','1'].includes(f.get('enabled')))await setPromotionEnabled(db,account,f.get('id'),f.get('enabled')==='1');
 else throw Error('Invalid action');
 return new Response(null,{status:303,headers:{Location:'/admin/pricing','Cache-Control':'no-store'}});
 }catch{return new Response('Unable to save. Check the values and dates, then return to pricing.',{status:400,headers});}
 }
 if(request.method!=='GET')return new Response('Method not allowed',{status:405,headers});
 const prices=await currentPrices(db);
 const promotions=(await db.prepare('SELECT p.*, (SELECT COUNT(*) FROM promotion_redemptions r WHERE r.promotion_id=p.id) AS used FROM promotions p ORDER BY created_at DESC LIMIT 100').all()).results;
 const cards=prices.map(p=>'<form method="post"><h3>'+esc(labels[p.service])+'</h3><input type="hidden" name="action" value="price"><input type="hidden" name="service" value="'+esc(p.service)+'"><label>Price (£)<input name="amount" required inputmode="decimal" value="'+money(p.amount_pence)+'"></label><label>Effective date (UTC, optional)<input type="datetime-local" name="effective"></label><button>Save price</button></form>').join('');
 const offers=promotions.map(p=>'<form method="post"><h3>'+esc(p.name)+'</h3><p>'+esc(p.code)+' · '+esc(p.kind==='fixed'?'£'+money(p.value):p.value+'%')+' · '+esc(p.used)+' used</p><p>'+esc(new Date(p.starts_at*1000).toISOString())+' to '+esc(new Date(p.ends_at*1000).toISOString())+'</p><input type="hidden" name="action" value="toggle"><input type="hidden" name="id" value="'+esc(p.id)+'"><input type="hidden" name="enabled" value="'+(p.enabled?0:1)+'"><button>'+(p.enabled?'Pause':'Enable')+'</button></form>').join('');
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pricing &amp; Promotions</title><style>*{box-sizing:border-box}body{font:16px system-ui;background:#e7f7f5;color:#073c4a;margin:auto;max-width:760px;padding:20px}form{background:white;padding:18px;border-radius:14px;margin:12px 0}label{display:block;margin:10px 0}input,select,button{display:block;width:100%;padding:12px;font:inherit;border:1px solid #aaccc8;border-radius:8px}button{background:#073c4a;color:white;margin-top:12px}a{color:#073c4a}</style><a href="/dashboard">Back to dashboard</a><h1>Pricing &amp; Promotions</h1><p>Existing bookings retain their agreed prices. Dates use UTC.</p>'+cards+'<h2>Create coded promotion</h2><form method="post"><input type="hidden" name="action" value="promotion"><label>Name<input required name="name" maxlength="120"></label><label>Code<input required name="code" pattern="[A-Za-z0-9_-]{1,40}"></label><label>Service<select name="service"><option value="all">All hourly services</option><option value="regular">Regular</option><option value="one-off">One-off</option><option value="deep">Deep</option></select></label><label>Type<select name="kind"><option value="percent">Percentage</option><option value="fixed">Fixed pounds</option></select></label><label>Discount value<input required name="value" inputmode="decimal"></label><label>Start (UTC)<input required type="datetime-local" name="start"></label><label>End (UTC)<input required type="datetime-local" name="end"></label><label>Usage limit (optional)<input type="number" min="1" name="limit"></label><button>Create promotion</button></form><h2>Existing promotions</h2>'+offers+'</html>',{headers});
}

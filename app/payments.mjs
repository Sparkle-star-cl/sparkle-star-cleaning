// Server-only integration. Requires D1, Stripe secrets and an outbox dispatcher.
async function stripe(env,path,body,key){
 const headers={Authorization:'Bearer '+env.STRIPE_SECRET_KEY};
 if(body)headers['Content-Type']='application/x-www-form-urlencoded';
 if(key)headers['Idempotency-Key']=key;
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers,body});
 if(!r.ok)throw new Error('Stripe request failed');
 return r.json();
}
export async function createCheckout(env,bookingId){
 const b=await env.DB.prepare("SELECT b.id,b.customer_amount_pence,a.email,p.first_name FROM bookings b JOIN accounts a ON a.id=b.customer_id LEFT JOIN customer_profiles p ON p.account_id=a.id WHERE b.id=? AND b.status='completed' AND b.checklist_completed=1").bind(bookingId).first();
 if(!b||!Number.isInteger(b.customer_amount_pence)||b.customer_amount_pence<=0)throw new Error('Invalid completed booking');
 await env.DB.prepare("INSERT OR IGNORE INTO payments(booking_id,amount_pence) VALUES(?,?)").bind(b.id,b.customer_amount_pence).run();
 const p=await env.DB.prepare('SELECT * FROM payments WHERE booking_id=?').bind(b.id).first();
 if(p.status==='paid'||p.amount_pence!==b.customer_amount_pence)throw new Error('Payment unavailable');
 if(p.stripe_session_id)return stripe(env,'checkout/sessions/'+encodeURIComponent(p.stripe_session_id));
 const body=new URLSearchParams({mode:'payment',customer_email:b.email,'line_items[0][price_data][currency]':'gbp','line_items[0][price_data][product_data][name]':'Sparkle Star Cleaning','line_items[0][price_data][unit_amount]':String(p.amount_pence),'line_items[0][quantity]':'1','metadata[app_booking_id]':b.id,success_url:env.APP_ORIGIN+'/payment-result',cancel_url:env.APP_ORIGIN+'/bookings'});
 const s=await stripe(env,'checkout/sessions',body,'ssc-app-booking/'+b.id);
 await env.DB.prepare('UPDATE payments SET stripe_session_id=? WHERE booking_id=? AND stripe_session_id IS NULL').bind(s.id,b.id).run();
 return s;
}
export async function paymentWebhook(request,env){
 const raw=await request.text(), parts=(request.headers.get('Stripe-Signature')||'').split(',');
 const t=parts.find(x=>x.startsWith('t='))?.slice(2);
 if(!env.STRIPE_WEBHOOK_SECRET||!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return new Response('Invalid signature',{status:400});
 const enc=new TextEncoder(), key=await crypto.subtle.importKey('raw',enc.encode(env.STRIPE_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 let ok=false;
 for(const part of parts.filter(x=>/^v1=[a-f0-9]{64}$/i.test(x))){
 const bytes=Uint8Array.from(part.slice(3).match(/../g),x=>parseInt(x,16));
 if(await crypto.subtle.verify('HMAC',key,bytes,enc.encode(t+'.'+raw)))ok=true;
 }
 if(!ok)return new Response('Invalid signature',{status:400});
 const e=JSON.parse(raw);
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(e.type))return new Response('OK');
 const s=e.data.object;
 if(!s.metadata?.app_booking_id||s.payment_status!=='paid')return new Response('OK');
 const p=await env.DB.prepare('SELECT * FROM payments WHERE booking_id=? AND stripe_session_id=?').bind(s.metadata.app_booking_id,s.id).first();
 if(!p||s.currency!=='gbp'||s.mode!=='payment'||s.amount_total!==p.amount_pence)return new Response('Payment mismatch',{status:409});
 await env.DB.batch([
 env.DB.prepare("UPDATE payments SET status='paid',paid_at=COALESCE(paid_at,CURRENT_TIMESTAMP) WHERE booking_id=?").bind(p.booking_id),
 env.DB.prepare("INSERT OR IGNORE INTO email_outbox(id,booking_id,kind) VALUES(?,?,'payment_thanks')").bind('thanks/'+p.booking_id,p.booking_id),
 env.DB.prepare('INSERT OR IGNORE INTO stripe_events(id) VALUES(?)').bind(e.id)
 ]);
 return new Response('OK');
}

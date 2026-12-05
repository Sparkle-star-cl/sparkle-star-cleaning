// Server-only helpers. Secrets must be supplied through Worker secret bindings.
export async function createCheckout(env,bookingId){
 const p=await env.DB.prepare("SELECT p.amount_pence,p.status,a.email FROM payments p JOIN bookings b ON b.id=p.booking_id JOIN accounts a ON a.id=b.customer_id WHERE p.booking_id=? AND b.status='completed'").bind(bookingId).first();
 if(!p||p.status!=='pending'||p.amount_pence<=0)throw new Error('Payment unavailable');
 const body=new URLSearchParams({mode:'payment',success_url:'https://app.sparklestarcleaning.co.uk/payment-result',cancel_url:'https://app.sparklestarcleaning.co.uk/payments',customer_email:p.email,'metadata[booking_id]':bookingId,'line_items[0][quantity]':'1','line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':String(p.amount_pence),'line_items[0][price_data][product_data][name]':'Sparkle Star Cleaning service'});
 const response=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':'ssc-app-checkout-'+bookingId},body});
 if(!response.ok)throw new Error('Checkout creation failed');
 const s=await response.json();
 const result=await env.DB.prepare("UPDATE payments SET stripe_session_id=? WHERE booking_id=? AND status='pending' AND (stripe_session_id IS NULL OR stripe_session_id=?)").bind(s.id,bookingId,s.id).run();
 if(result.meta.changes!==1)throw new Error('Checkout conflict');
 return s.url;
}
export async function processStripeEvent(env,request){
 const raw=await request.text();
 const fields=(request.headers.get('Stripe-Signature')||'').split(',').map(x=>x.split('='));
 const t=fields.find(x=>x[0]==='t')?.[1];
 if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return new Response('Invalid signature',{status:400});
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(env.STRIPE_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 let valid=false;
 for(const [,sig] of fields.filter(x=>x[0]==='v1')){
 if(!/^[a-f0-9]{64}$/i.test(sig))continue;
 const bytes=Uint8Array.from(sig.match(/../g),x=>parseInt(x,16));
 if(await crypto.subtle.verify('HMAC',key,bytes,enc.encode(t+'.'+raw)))valid=true;
 }
 if(!valid)return new Response('Invalid signature',{status:400});
 const e=JSON.parse(raw);
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(e.type))return new Response('OK');
 const s=e.data.object;
 if(s.payment_status!=='paid'||s.currency!=='gbp')return new Response('OK');
 const p=await env.DB.prepare('SELECT booking_id,amount_pence FROM payments WHERE stripe_session_id=?').bind(s.id).first();
 if(!p)return new Response('Unknown session',{status:503});
 if(p.amount_pence!==s.amount_total||p.booking_id!==s.metadata?.booking_id)return new Response('Payment mismatch',{status:400});
 await env.DB.batch([
 env.DB.prepare("UPDATE payments SET status='paid',paid_at=COALESCE(paid_at,CURRENT_TIMESTAMP) WHERE booking_id=? AND stripe_session_id=?").bind(p.booking_id,s.id),
 env.DB.prepare("INSERT INTO email_outbox(id,booking_id,kind) VALUES(?,?,'payment_thanks') ON CONFLICT(booking_id,kind) DO NOTHING").bind(crypto.randomUUID(),p.booking_id),
 env.DB.prepare('INSERT INTO stripe_events(id) VALUES(?) ON CONFLICT(id) DO NOTHING').bind(e.id)
 ]);
 return new Response('OK');
}
// Requires webhook routing, test-mode validation, checkout expiry recovery,
// outbox delivery, and a scheduled retry process before production use.

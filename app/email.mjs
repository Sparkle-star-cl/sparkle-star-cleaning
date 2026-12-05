import {createCheckout} from './payments.mjs';
export async function deliverEmail(env,id){
 const now=Math.floor(Date.now()/1000);
 const claim=await env.DB.prepare("UPDATE email_outbox SET state='sending',attempts=attempts+1,lease_until=? WHERE id=? AND (state='pending' OR (state='sending' AND lease_until<?))").bind(now+300,id,now).run();
 if(!claim.meta.changes)return;
 const row=await env.DB.prepare("SELECT o.*,a.email,p.first_name,b.customer_amount_pence,py.status AS payment_status FROM email_outbox o JOIN bookings b ON b.id=o.booking_id JOIN accounts a ON a.id=b.customer_id LEFT JOIN customer_profiles p ON p.account_id=a.id LEFT JOIN payments py ON py.booking_id=b.id WHERE o.id=?").bind(id).first();
 const name=row.first_name||'there';
 let subject,message;
 if(row.kind==='payment_request'){
 if(row.payment_status==='paid'){await env.DB.prepare("UPDATE email_outbox SET state='sent' WHERE id=?").bind(id).run();return;}
 const session=await createCheckout(env,row.booking_id);
 if(session.status!=='open'||!session.url)throw new Error('Checkout needs review');
 subject='Sparkle Star Cleaning – Payment Link';
 message='Dear '+name+',\n\nYour cleaning service has now been completed. Please use the secure payment link below to pay £'+(row.customer_amount_pence/100).toFixed(2)+'.\n\n'+session.url+'\n\nKind regards,\nSparkle Star Cleaning';
 }else{
 if(row.payment_status!=='paid')throw new Error('Payment not confirmed');
 subject='Thank You for Choosing Sparkle Star Cleaning! ✨';
 message=`Dear ${name},

Thank you for choosing Sparkle Star Cleaning. We are pleased to confirm that your payment has been successfully received.

We truly appreciate your trust in our services and hope you are delighted with the results of your cleaning. It has been a pleasure helping you keep your home fresh, clean and sparkling.

Your satisfaction means a great deal to us, and we look forward to welcoming you back whenever you need us.

Thank you again for supporting our business!

Warm regards,

The Sparkle Star Cleaning Team
✨ A little sparkle makes all the difference.

www.sparklestarcleaning.co.uk`;
 }
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'ssc-app/'+id},body:JSON.stringify({from:'Sparkle Star Cleaning <hello@sparklestarcleaning.co.uk>',to:[row.email],subject,text:message})});
 if(!r.ok)throw new Error('Email provider failed');
 const sent=await r.json();
 await env.DB.prepare("UPDATE email_outbox SET state='sent',provider_id=?,lease_until=NULL WHERE id=?").bind(sent.id,id).run();
}
// Dispatcher must cap retries within provider idempotency window and flag ambiguous deliveries for manual review.

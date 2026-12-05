import {authenticatedAccount,sameOriginMutation} from './access.mjs';
import {paymentWebhook} from './payments.mjs';
import {deliverEmail} from './email.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export default {
 async fetch(request,env){
  try{
   const path=new URL(request.url).pathname;
   if(request.method==='POST'&&path==='/api/stripe-webhook')return await paymentWebhook(request,env);
   if(request.method==='POST'&&path==='/api/complete'){
    if(!sameOriginMutation(request))return json({error:'Forbidden'},403);
    const a=await authenticatedAccount(request,env.DB);
    if(!a||!['admin','cleaner'].includes(a.role))return json({error:'Forbidden'},403);
    const {bookingId}=await request.json();
    if(typeof bookingId!=='string'||bookingId.length>128)return json({error:'Invalid booking'},400);
    const guard="id=? AND (cleaner_id=? OR ?='admin') AND checklist_completed=1 AND status IN ('accepted','completed') AND starts_at+duration_minutes*60<=?";
    const args=[bookingId,a.id,a.role,Math.floor(Date.now()/1000)];
    const result=await env.DB.batch([
     env.DB.prepare("UPDATE bookings SET status='completed' WHERE "+guard).bind(...args),
     env.DB.prepare("INSERT OR IGNORE INTO email_outbox(id,booking_id,kind) SELECT 'request/'||id,id,'payment_request' FROM bookings WHERE "+guard+" AND status='completed'").bind(...args)
    ]);
    if(!result[0].meta.changes)return json({error:'Booking unavailable or checklist incomplete'},409);
    return json({completed:true,paymentRequestQueued:true});
   }
   return json({error:'Not found'},404);
  }catch{return json({error:'Request failed'},500);}
 },
 async scheduled(controller,env){
  // Conservative retry policy: ambiguous sends require operator review rather than duplicate delivery.
  const rows=await env.DB.prepare("SELECT id FROM email_outbox WHERE state='pending' AND attempts=0 ORDER BY id LIMIT 20").all();
  for(const row of rows.results){
   try{await deliverEmail(env,row.id);}catch{console.error('Email delivery requires review',row.id);}
  }
 }
};

import {authenticatedAccount,bookingForAccount} from './access.mjs';
import {dashboard} from './dashboard.mjs';
import {overview} from './admin-overview.mjs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
export default {async fetch(request,env){
 if(env.APP_PREVIEW_ENABLED!=='true')return new Response('Sparkle Star Cleaning app is being prepared.',{status:503,headers:{...headers,'Retry-After':'3600'}});
 try{
 const path=new URL(request.url).pathname;
 if(request.method!=='GET')return reply({error:'Method not allowed'},405);
 const account=await authenticatedAccount(request,env.DB);
 if(!account)return reply({error:'Sign-in required'},401);
 if(path==='/'||path==='/dashboard')return dashboard(account);
 if(path==='/api/admin/overview'){
 if(account.role!=='admin')return reply({error:'Forbidden'},403);
 return reply(await overview(env.DB,account));
 }
 const match=path.match(/^\/api\/bookings\/([a-zA-Z0-9-]{1,80})$/);
 if(match){const b=await bookingForAccount(env.DB,account,match[1]);return b?reply(b):reply({error:'Not found'},404);}
 return reply({error:'Not found'},404);
 }catch{return reply({error:'Service temporarily unavailable'},503);}
}};

// Server-rendered dashboard shell. Call only after authenticating the account.
const sections={
 customer:[['Bookings','Manage your cleaning appointments'],['Regular cleaning','Manage your preferred weekly schedule'],['Messages','Contact your assigned cleaner'],['Payments','View your payments'],['Feedback','Rate your cleaning experience']],
 cleaner:[['Assigned jobs','View your cleaning appointments'],['Availability','Manage your working hours'],['Checklist','Complete your cleaning tasks'],['Messages','Contact your assigned customers'],['Earnings','View your own pay and earnings'],['Feedback','View and submit ratings']],
 admin:[['Customers','Manage customer accounts'],['Cleaners','Approve cleaners and manage pay rates'],['Bookings','Assign and oversee cleaning jobs'],['Payments','Monitor customer payments'],['Service quality','Review ratings and feedback'],['Messages','Oversee booking communications']]
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function dashboard(account){
 if(!account||!Object.hasOwn(sections,account.role))return new Response('Forbidden',{status:403});
 const role=account.role;
 const cards=sections[role].map(([title,description])=>'<article><h2>'+esc(title)+'</h2><p>'+esc(description)+'</p><small>Coming soon</small></article>').join('');
 return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sparkle Star Cleaning</title><style> *{box-sizing:border-box}body{margin:0;font:16px system-ui,sans-serif;color:#073c4a;background:#e7f7f5}header{background:#079a97;color:white;padding:24px}main{max-width:1000px;margin:auto;padding:24px}h1{font-size:28px}h2{font-size:19px;margin-top:0}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}article{background:white;border-radius:16px;padding:22px;border:1px solid #cce5e2}small{color:#52666a}p{line-height:1.5}</style></head><body><header><strong>✦ Sparkle Star Cleaning</strong></header><main><h1>'+esc(role==='admin'?'Business dashboard':role==='cleaner'?'Cleaner dashboard':'Your cleaning dashboard')+'</h1><p>Welcome to Sparkle Star Cleaning.</p><section>'+cards+'</section></main></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'}});
}

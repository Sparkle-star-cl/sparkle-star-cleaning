// All dates and start times are London local calendar values.
export const opening = Object.freeze({start:510,end:1230,closedWeekday:0});
export function slots(date, minutes) {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(minutes) || minutes<180 || minutes>600 || minutes%30) return [];
 const day=new Date(date+'T12:00:00Z');
 if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10)!==date || day.getUTCDay()===0) return [];
 const out=[];
 for(let t=opening.start;t+minutes<=opening.end;t+=30) out.push(String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'));
 return out;
}
// Customer prices only. Intro eligibility must be verified by the server.
export function quotePence(service,minutes,firstRegular=false){
 if(!Number.isInteger(minutes)||minutes<180||minutes>600||minutes%30) throw new Error('Invalid duration');
 const rate=service==='regular'?(firstRegular?1500:1800):service==='one-off'?2300:service==='deep'?2500:null;
 if(rate===null) throw new Error('Manual quote required');
 return rate*minutes/60;
}

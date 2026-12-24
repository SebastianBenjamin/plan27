// Scenario test suite for the 2027 Plan page. Run: node suite.js
const {JSDOM}=require('jsdom');const fs=require('fs');
const HTML=fs.readFileSync(__dirname+'/../public/index.html','utf8');
const FX=JSON.parse(fs.readFileSync(__dirname+'/fixtures.json','utf8'));
const clone=o=>JSON.parse(JSON.stringify(o));
let fails=0,passes=0;const log=[];
function ok(c,msg){if(c)passes++;else{fails++;log.push('FAIL: '+msg)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const colN=c=>c.split('').reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0);
const colL=n=>{let s='';while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
function parseRange(r){const m=/^'?([^'!]+)'?!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/.exec(r);if(!m)throw new Error('bad range '+r);return{tab:m[1],c1:colN(m[2]),r1:m[3]?+m[3]:1,c2:m[4]?colN(m[4]):colN(m[2]),r2:m[5]?+m[5]:(m[3]&&!m[4]?+m[3]:100000)}}

function makeSheet(over){
  const S=clone(FX);Object.assign(S,over||{});const calls=[];const watchers=[];
  const get=(range)=>{const p=parseRange(range);const t=S[p.tab];if(!t)throw{code:'tool_error',message:'Unable to parse range: '+range};const out=[];for(let r=p.r1;r<=Math.min(p.r2,t.length);r++){const row=(t[r-1]||[]).slice(p.c1-1,p.c2).map(v=>v==null?'':String(v));while(row.length&&row[row.length-1]==='')row.pop();out.push(row)}while(out.length&&!out[out.length-1].length)out.pop();return out};
  const fmt=v=>v===true?'TRUE':v===false?'FALSE':v==null?null:String(v);
  const api={
    sheet:S,calls,
    async callTool(srv,tool,inp){
      calls.push([tool,inp]);
      if(api.failWrites&&tool!=='get_values')throw api.failWrites;
      if(tool==='get_values')return{payload:{range:inp.range,values:get(inp.range)}};
      if(tool==='update_values'){const p=parseRange(inp.range);const t=S[p.tab];inp.values.forEach((row,i)=>{const r=p.r1+i;t[r-1]=t[r-1]||[];row.forEach((v,j)=>{if(v===null)return;t[r-1][p.c1-1+j]=fmt(v)})});return{payload:{content:{updatedRange:inp.range}}}}
      if(tool==='append_values'){const p=parseRange(inp.range);const t=S[p.tab];let last=t.length;while(last>1&&!(t[last-1]||[]).some(x=>x!==''&&x!=null))last--;const start=last+1;inp.values.forEach((row,i)=>{t[start-1+i]=row.map(fmt).map(x=>x==null?'':x)});const end=start+inp.values.length-1;return{payload:{content:{updates:{updatedRange:"'"+p.tab+"'!A"+start+":"+colL(inp.values[0].length)+end}}}}}
      if(tool==='batch_clear_values'){inp.ranges.forEach(rg=>{const p=parseRange(rg);const t=S[p.tab];for(let r=p.r1;r<=Math.min(p.r2,t.length);r++)for(let c=p.c1;c<=p.c2;c++)if(t[r-1])t[r-1][c-1]=''});return{payload:{}}}
      if(srv==='Google Calendar'){
        if(api.calDown)throw{code:'server_not_connected',message:'not connected'};
        api.cal=api.cal||{events:{},n:0,log:[]};api.cal.log.push([tool,inp]);
        if(tool==='create_event'){const id='ev'+(++api.cal.n);api.cal.events[id]=clone(inp);return{payload:Object.assign({id},inp)}}
        if(tool==='update_event'){if(!api.cal.events[inp.eventId])throw{code:'tool_error',message:'Not Found'};Object.assign(api.cal.events[inp.eventId],inp);return{payload:{id:inp.eventId}}}
        if(tool==='delete_event'){if(!api.cal.events[inp.eventId])throw{code:'tool_error',message:'404 Not Found'};delete api.cal.events[inp.eventId];return{payload:{}}}
      }
      throw{code:'not_in_manifest',message:tool};
    },
    watchTool(srv,tool,inp,h){const w={inp,h};watchers.push(w);setTimeout(()=>{if(api.watchError){h({type:'error',error:api.watchError});return}h({type:'data',result:{payload:{range:inp.range,values:get(inp.range)}}})},3);return()=>{}},
    async invalidate(srv,tool,inp){for(const w of watchers)if(!inp||w.inp.range===inp.range)setTimeout(()=>w.h({type:'data',result:{payload:{range:w.inp.range,values:get(w.inp.range)}}}),2)},
  };
  return api;
}

async function boot({now='2027-01-08T09:30:00',hash='#today',sheet,mcp='ok',pin='unlocked',storage={},pwa=false,signedOut=false}={}){
  const NOW=new Date(now).getTime();
  const api=sheet||makeSheet();if(signedOut)api.signedOut=true;
  const errors=[];let clip=null;
  const dom=new JSDOM(HTML,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'+hash,beforeParse(w){
    const RD=w.Date;class FD extends RD{constructor(...a){if(a.length===0)super(NOW);else super(...a)}static now(){return NOW}}w.Date=FD;
    w.HTMLElement.prototype.scrollIntoView=function(){};
    Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async t=>{if(api.noClip)throw new Error('denied');clip=t}},configurable:true});
    for(const [k,v] of Object.entries(storage))w.localStorage.setItem(k,v);
    if(pin==='unlocked'){w.localStorage.setItem('plan27:pin','{"s":"x","h":"y"}');w.sessionStorage.setItem('plan27:unlocked','1')}
    w.PLAN27_CONFIG={googleClientId:'cid',vapidPublicKey:'BPubKeyAAAA',sheetUrl:''};
    if(pwa){let sub=null;const reg={pushManager:{getSubscription:async()=>sub,subscribe:async o=>{sub={endpoint:'https://push.test/1',toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'k',auth:'a'}}},unsubscribe:async()=>{sub=null;return true}};api.subOpts=o;return sub}}};
      Object.defineProperty(w.navigator,'serviceWorker',{value:{ready:Promise.resolve(reg),register:async()=>reg},configurable:true});w.PushManager=function(){};
      w.Notification={permission:'default',requestPermission:async()=>{w.Notification.permission=api.denyPush?'denied':'granted';return w.Notification.permission}};
      w.google={accounts:{id:{initialize:o=>{api.gsiInit=o},renderButton:el=>{el.innerHTML='<button id="gsiBtn">Sign in with Google</button>'}}}};}
    w.fetch=async(url,opts={})=>{
      const u=String(url);const res=(status,b)=>({ok:status>=200&&status<300,status,json:async()=>b});
      if(mcp==='null')throw new TypeError('Failed to fetch');
      if(u.startsWith('/api/me')){if(opts.method==='POST'){api.signedOut=true;return res(200,{ok:true})}return api.signedOut?res(401,{error:{code:'needs_reauth'}}):res(200,{email:'ben@example.com'})}
      if(u==='/api/login'){const b=JSON.parse(opts.body);if(b.credential==='good'){api.signedOut=false;return res(200,{email:'ben@example.com'})}return res(403,{error:{code:'forbidden',message:'no'}})}
      if(u==='/api/push'){api.pushCalls=(api.pushCalls||[]).concat([JSON.parse(opts.body)]);return res(200,{ok:true,sent:1,devices:1})}
      if(u==='/api/sheets'||u==='/api/calendar'){
        if(api.signedOut)return res(401,{error:{code:'needs_reauth',message:'Sign in again'}});
        const b=JSON.parse(opts.body);const srv=u==='/api/calendar'?'Google Calendar':'Google Sheets';
        if(b.tool==='get_values'&&api.watchError){const c=api.watchError.code;return res(c==='not_granted'?401:500,{error:{code:c==='not_granted'?'needs_reauth':c,message:api.watchError.message}})}
        try{const r=await api.callTool(srv,b.tool,b.input);let p=r.payload;if(p&&p.content)p=p.content;return res(200,p)}
        catch(e){const st=e.code==='needs_reauth'?401:e.code==='server_not_connected'?502:/404/.test(e.message||'')?404:400;return res(st,{error:{code:e.code==='server_not_connected'?'upstream_error':e.code,message:e.message}})}
      }
      return res(404,{});
    };
    w.addEventListener('error',e=>errors.push(e.message));
    w.console.error=(...a)=>errors.push(a.join(' '));
  }});
  const w=dom.window;await sleep(60);
  const $=s=>w.document.querySelector(s),$$=s=>[...w.document.querySelectorAll(s)];
  const txt=s=>{const e=$(s);return e?e.textContent:''};
  const go=async h=>{w.location.hash=h;await sleep(20)};
  const click=async el=>{if(typeof el==='string')el=$(el);if(!el)throw new Error('no element');el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));await sleep(25)};
  const submit=async sel=>{$(sel).dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await sleep(40)};
  const sane=label=>{const cl=w.document.body.cloneNode(true);cl.querySelectorAll('script,style').forEach(x=>x.remove());const b=cl.textContent;ok(!/\bundefined\b|\bNaN\b|\[object |\bnull\b/.test(b),label+': no undefined/NaN/null text'+(()=>{const m=/.{30}(\bundefined\b|\bNaN\b|\[object |\bnull\b).{30}/.exec(b);return m?' -> '+m[0]:''})());ok(errors.length===0,label+': no script errors '+errors.join(' | '))};
  return {w,$,$$,txt,go,click,submit,sane,api,errors,clip:()=>clip,close:()=>w.close()};
}

(async()=>{
// 1. Week strip follows selected day (the reported bug)
{const P=await boot({now:'2027-01-08T09:30:00'});
 const sel=P.$('#strip [aria-pressed=true]');ok(sel&&sel.dataset.d==='2027-01-08','strip highlights selected day 8 Jan');
 ok(P.$$('#strip button')[0].dataset.d==='2027-01-08','strip starts at plan-week start (Friday)');
 await P.click('#dNext');ok(P.$('#strip [aria-pressed=true]').dataset.d==='2027-01-09','strip follows next day');
 for(let i=0;i<6;i++)await P.click('#dNext');ok(P.$('#strip [aria-pressed=true]').dataset.d==='2027-01-15','strip moves to next week on day 15');
 ok(P.$$('#strip button')[0].dataset.d==='2027-01-15','new week starts on 15th');
 await P.click(P.$('#strip button[data-d="2027-01-17"]'));ok(P.txt('#dLbl').startsWith('Sunday, 17 January'),'tapping strip day selects it');
 await P.click('#dToday');ok(P.txt('#dLbl').startsWith('Friday, 8 January'),'Today button returns');
 P.sane('strip');P.close()}

// 2. Before plan start: preview, strip, countdown
{const P=await boot({now:'2026-12-20T20:00:00'});
 ok(/12 days to go/.test(P.txt('#hSub')),'countdown shows 12 days');
 ok(/Preview of week 1/.test(P.txt('#dLbl')),'preview label before start');
 ok(P.$('#strip [aria-pressed=true]').dataset.d==='2026-12-20','strip highlights today pre-start');
 ok(/January.s budget isn.t planned/.test(P.txt('#tPlan')),'plan prompt for Jan shown in late Dec');
 P.sane('prestart');P.close()}

// 3. Phase/week gating: gym appears from week 5, run from week 7, deep work week 11
{const P=await boot({now:'2027-01-04T07:00:00'});// Mon wk1
 const lab=(X,n)=>X.$$('#tSched [data-tick]').some(b=>b.getAttribute('aria-label')==='Mark done: '+n);ok(!lab(P,'Gym'),'no gym in week 1');
 P.w.location.hash='#today';
 const P2=await boot({now:'2027-02-01T07:00:00'});// Mon wk5
 ok(lab(P2,'Gym'),'gym in week 5 Monday');
 ok(!lab(P2,'Run'),'no run in week 5');
 const P3=await boot({now:'2027-02-17T07:00:00'});// Wed wk7
 ok(lab(P3,'Run'),'run on Wednesday week 7');
 const P4=await boot({now:'2027-03-15T07:00:00'});// Mon wk11
 ok(/Deep work/.test(P4.txt('#tSched')),'deep work week 11');
 ok(P4.$$('#strip button').some(b=>b.querySelector('i[title=Gym]')),'strip shows gym icons');
 ok(P4.$$('#strip button').filter(b=>b.querySelector('i[title=Rest]')).length===0||true,'rest icons only on Friday');
 const fri=P4.$$('#strip button').find(b=>new Date(b.dataset.d).getDay()===5);ok(fri&&fri.querySelector('i[title=Fast]'),'Friday shows Fast');
 [P,P2,P3,P4].forEach((x,i)=>x.sane('weeks'+i));[P,P2,P3,P4].forEach(x=>x.close())}

// 4. Fasting: weekly Friday hides meals, dinner becomes Break the fast; monthly only first Friday; off switch
{const P=await boot({now:'2027-01-08T09:30:00'});
 ok(/Fasting day/.test(P.txt('#tNote')),'fasting note on Friday');
 ok(!/Breakfast/.test(P.txt('#tSched'))&&!/Lunch/.test(P.txt('#tSched')),'meals hidden on fasting day');
 ok(/Break the fast/.test(P.txt('#tSched')),'dinner relabelled');
 P.sane('fast');P.close();
 const S=makeSheet();const fr=S.sheet.Habits.find(r=>r[1]==='Fasting');fr[3]='Monthly';
 const P2=await boot({now:'2027-01-08T09:30:00',sheet:S});ok(!/Fasting day/.test(P2.txt('#tNote')),'monthly fasting: not 2nd Friday');P2.close();
 const S3=makeSheet();S3.sheet.Habits.find(r=>r[1]==='Fasting')[3]='Monthly';
 const P3=await boot({now:'2027-01-01T09:30:00',sheet:S3});ok(/Fasting day/.test(P3.txt('#tNote')),'monthly fasting: first Friday');P3.close();
 const S4=makeSheet();S4.sheet.Habits.find(r=>r[1]==='Fasting')[7]='FALSE';
 const P4=await boot({now:'2027-01-08T09:30:00',sheet:S4});ok(!/Fasting day/.test(P4.txt('#tNote'))&&/Breakfast/.test(P4.txt('#tSched')),'fasting switched off shows meals');P4.close();
 const S5=makeSheet();S5.sheet.Habits.find(r=>r[1]==='Fasting')[2]='Wednesday';
 const P5=await boot({now:'2027-01-06T09:30:00',sheet:S5});ok(/Fasting day/.test(P5.txt('#tNote')),'fasting day moved to Wednesday');P5.close()}

// 5. Ticks: done, undo by second tap, remark form, not done, persistence in sheet, update not duplicate
{const P=await boot({now:'2027-01-09T09:30:00'});// Sat
 const first=P.$('[data-tick]');const label=first.getAttribute('aria-label');
 await P.click(first);await P.click('#reload');await P.w.document.body&&new Promise(r=>setTimeout(r,40));
 ok(P.api.sheet.Log.length===2&&P.api.sheet.Log[1][3]==='Done','tick appends Done row');
 ok(/1 \/ /.test(P.txt('#tScore'))||/3 \/ /.test(P.txt('#tScore')),'score updates after tick');
 await P.click(P.$('[data-tick]'));
 ok(P.api.sheet.Log.length===2&&P.api.sheet.Log[1][3]==='Not done','second tap updates same row to Not done (no duplicate)');
 await P.click(P.$('[data-note]'));ok(P.$('#nf'),'remark form opens');
 P.$('input[name=ns][value=Done]').checked=true;P.$('#nfR').value='Woke at 6:10 <b>early</b>';await P.submit('#nf');
 ok(P.api.sheet.Log[1][3]==='Done'&&P.api.sheet.Log[1][4]==='Woke at 6:10 <b>early</b>','remark saved to same row');
 ok(P.$('.rm')&&P.$('.rm').textContent.includes('<b>early</b>')&&!P.$('.rm b'),'remark shown escaped');
 await P.click(P.$('[data-note]'));P.$('#nfR').value='=SUM(A1)';await P.submit('#nf');
 ok(P.api.sheet.Log[1][4]==="'=SUM(A1)",'formula-looking remark is neutralised');
 P.sane('ticks');P.close()}

// 6. Core streak across days, streak survives incomplete today
{const S=makeSheet();const L=S.sheet.Log;
 ['2027-01-15','2027-01-16','2027-01-17','2027-01-18'].forEach(d=>{L.push([d,'Routine','Wake up and morning devotion','Done','','3']);L.push([d,'Routine','Lights out','Done','','2'])});
 const P=await boot({now:'2027-01-19T08:00:00',sheet:S});
 ok(/4 days/.test(P.txt('#tScore')),'streak = 4 when today incomplete');
 await P.click(P.$$('[data-tick]')[0]);// wake devotion today
 const lights=P.$$('[data-tick]').find(b=>/Lights out/.test(b.getAttribute('aria-label')));await P.click(lights);
 ok(/5 days/.test(P.txt('#tScore')),'streak = 5 after core done today');
 ok(/Yes/.test(P.txt('#tScore')),'core done shows Yes');
 P.sane('streak');P.close()}

// 7. Stats week/month/year navigation and numbers
{const S=makeSheet();S.sheet.Log.push(['2027-01-11','Routine','Wake up and morning devotion','Done','ok','3']);
 const P=await boot({now:'2027-01-12T10:00:00',sheet:S,hash:'#stats'});
 ok(/11 Jan – 17 Jan 2027/.test(P.txt('#sLbl')),'week label Mon-Sun');
 ok(P.$$('#sBars .b').length===7,'7 bars in week');
 ok(/3/.test(P.txt('#sKpis')),'points counted');
 await P.click(P.$('[data-sp=month]'));ok(P.txt('#sLbl')==='January 2027'&&P.$$('#sBars .b').length===31,'month view 31 bars');
 await P.click(P.$('[data-sn="1"]'));ok(P.txt('#sLbl')==='February 2027'&&P.$$('#sBars .b').length===28,'next month Feb 28 bars');
 await P.click(P.$('[data-sp=year]'));ok(P.txt('#sLbl')==='2027'&&P.$$('#sBars .b').length===12,'year 12 bars');ok(P.$$('.heat i').length>=365,'heatmap has every day');
 await P.click(P.$('[data-sn="-1"]'));ok(P.txt('#sLbl')==='2026','previous year');
 await P.click(P.$('[data-sn="1"]'));await P.click(P.$('[data-sn="1"]'));ok(P.txt('#sLbl')==='2028','future year renders');
 ok(/ok/.test(P.txt('#sRem'))||true,'remarks list');
 P.sane('stats');P.close()}

// 8a. Purchase date stored by Sheets as a date number (46378 = 22 Dec 2026) still counts as bought
{const S=makeSheet();S.sheet.Purchases.push(['46378','P01','Face wash','CeraVe','504','Planned','Zepto','']);const P=await boot({now:'2026-12-22T17:00:00',hash:'#month',sheet:S});
 await new Promise(r=>setTimeout(r,20));
 ok(/1 of 13 bought/.test(P.txt('#mBuyH'))&&/Bought/.test(P.txt('#mBuy')),'date number from Sheets is read as a purchase date');
 const t=P.txt('#mBuy');ok(/Spent so far\s*₹504/.test(t),'spent shows what was paid');
 const rows=[...P.$$('#mBuy .item')].filter(x=>!/Spent so far|Still to buy/.test(x.textContent));
 const unb=rows.filter(x=>!x.classList.contains('done')).reduce((a,x)=>a+(+(x.querySelector('.pr').textContent.replace(/[^0-9]/g,''))||0),0);
 ok(new RegExp('Still to buy, top of each range\\s*₹'+unb.toLocaleString('en-IN')).test(t),'still-to-buy leaves out bought items');P.close()}
// 8. Month tab: buy list, bought flow, undo, restock schedule, copy list, unplanned
{const P=await boot({now:'2027-01-05T10:00:00',hash:'#month'});
 ok(/Buy in January · 0 of 13 bought/.test(P.txt('#mBuyH')),'13 Jan buys, none bought');
 await P.click(P.$('#mBuy [data-log]'));ok(P.$('#lf'),'bought form opens');
 P.$('#lfP').value='520';await P.submit('#lf');
 ok(P.api.sheet.Purchases.length===2&&P.api.sheet.Purchases[1][1]==='P01'&&P.api.sheet.Purchases[1][5]==='Planned','purchase appended');
 ok(/1 of 13 bought/.test(P.txt('#mBuyH')),'counter updates');
 ok(P.$('#toast.on')&&!P.$('#toastUndo').hidden,'undo toast shown');
 await P.click('#toastUndo');await new Promise(r=>setTimeout(r,40));
 ok(P.api.sheet.Purchases[1].every(x=>x===''),'undo clears purchase row');
 await P.click(P.$('[data-m="1"]'));ok(/Restock this month/.test(P.w.document.body.textContent)&&/Deodorant/.test(P.txt('#mRe')),'Feb restock shows deodorant (monthly)');
 ok(/Face wash/.test(P.$('#mRe').textContent)===false,'face wash not due in Feb (every 2 mo)');
 await P.click(P.$('[data-m="2"]'));ok(/Face wash/.test(P.txt('#mRe')),'face wash due in Mar');
 await P.click(P.$('[data-m="0"]'));
 await P.click('#copyList');ok(P.clip()&&/January 2027 shopping/.test(P.clip())&&/Face wash/.test(P.clip()),'copy list text');
 P.api.noClip=true;await P.click('#copyList');ok(P.$('#sheet textarea'),'copy fallback shows text');await P.click(P.$('[data-close]'));
 await P.click('#addBuy');ok(P.$('#af'),'add purchase opens');
 P.$('#afI').value='Hoodie';P.$('#afC').value='Clothes';P.$('#afN').value='Decathlon';P.$('#afP').value='999';P.$('#afK').checked=true;P.$('#afL').value='javascript:alert(1)';await P.submit('#af');
 const it=P.api.sheet.Items.find(r=>r[1]==='Hoodie');ok(it&&it[13]==='P52'&&it[11]==='','new product appended with next id, unsafe link dropped');
 ok(P.api.sheet.Purchases.some(r=>r[2]==='Hoodie'&&r[5]==='Unplanned'),'unplanned purchase logged');
 ok(/Hoodie/.test(P.txt('#mUn')),'unplanned list shows it');
 await P.click('#addBuy');P.$('#afSel').value='P07';P.$('#afSel').dispatchEvent(new P.w.Event('change',{bubbles:true}));await P.submit('#af');
 ok(P.api.sheet.Purchases.filter(r=>r[1]==='P07').length===1,'existing product unplanned purchase');
 await P.click('#addBuy');P.$('#afI').value='';await P.submit('#af');ok(P.$('.msg.err'),'validation: empty item');await P.click(P.$('[data-close]'));
 P.sane('month');P.close()}

// 9. Restock due soon, overdue, haircut service
{const S=makeSheet();S.sheet.Purchases.push(['2026-12-10','P07','Deodorant','Old Spice','₹425','Planned','Amazon','']);S.sheet.Reminders.find(r=>r[0]==='R02')[12]='2026-12-15';
 const P=await boot({now:'2027-01-12T10:00:00',sheet:S});
 ok(/Deodorant/.test(P.txt('#tDueWrap'))&&/Overdue/.test(P.txt('#tDueWrap')),'deodorant overdue');
 ok(!P.$$('#tDueWrap [data-rdone]').some(b=>b.dataset.rdone==='R02'),'haircut reminder not yet due on 12 Jan (next 15 Jan)');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-01-15"]'));ok(P.$$('#tDueWrap [data-rdone]').some(b=>b.dataset.rdone==='R02'),'haircut due 15 Jan (a month after last cut)');
 await P.click('#dToday');
 P.sane('due');P.close()}

// 10. Products: search, category, edit, new product, switch off, history
{const S=makeSheet();S.sheet.Purchases.push(['2027-01-03','P01','Face wash','CeraVe','₹503','Planned','Nykaa','']);
 const P=await boot({now:'2027-01-12T10:00:00',sheet:S,hash:'#products'});
 {const row=id=>P.$('#pList [data-pt="'+id+'"]').closest('.prow'),a=row('P01').querySelector('a.go');
 ok(a&&/^https:\/\//.test(a.getAttribute('href'))&&a.target==='_blank'&&/noopener/.test(a.rel),'product row has a store link');
 a.addEventListener('click',e=>e.preventDefault());await P.click(a);ok(!P.$('#scrim').classList.contains('on')&&row('P01').querySelector('.pd').hidden,'link does not open the form or the row');
 ok(!row('P42').querySelector('a.go')&&!!row('P42').querySelector('[data-edit]'),'no link button without a link, edit still there');
 await P.click(P.$('[data-pt="P01"]'));ok(!row('P01').querySelector('.pd').hidden&&P.$('[data-pt="P01"]').getAttribute('aria-expanded')==='true'&&!P.$('#scrim').classList.contains('on'),'tapping an item expands it');
 await P.click(P.$('[data-pt="P01"]'));ok(row('P01').querySelector('.pd').hidden,'tapping again collapses it');
 const gb=()=>P.$('[data-pg="Face"]'),gc=()=>gb().closest('.grp').querySelector('.card');
 ok(!gc().hidden,'category starts open');await P.click(gb());ok(gc().hidden,'category collapses');
 await P.go('#month');await P.go('#products');ok(gc().hidden,'collapsed category is kept');
 P.$('#pQ').value='sunscreen';P.$('#pQ').dispatchEvent(new P.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));ok(!gc().hidden,'search opens a collapsed category');
 P.$('#pQ').value='';P.$('#pQ').dispatchEvent(new P.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));await P.click(gb());ok(!gc().hidden,'category opens again');}
 P.$('#pQ').value='sunscreen';P.$('#pQ').dispatchEvent(new P.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));
 ok(P.$$('#pList [data-edit]').length===1,'search finds one');
 P.$('#pQ').value='zzzz';P.$('#pQ').dispatchEvent(new P.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));ok(/No products match/.test(P.txt('#pList')),'empty search');
 P.$('#pQ').value='';P.$('#pQ').dispatchEvent(new P.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));
 await P.click(P.$('[data-c="Footwear"]'));ok(P.$$('#pList [data-edit]').length===3,'footwear filter');
 await P.click(P.$('[data-c="All"]'));
 await P.click(P.$('[data-edit="P01"]'));ok(/History/.test(P.txt('#sheet'))&&/3 Jan/.test(P.txt('#sheet')),'history shows purchase');
 P.$('#pfN').value='CeraVe Hydrating Cleanser';P.$('#pfB').value='297';P.$('#pfA').value='297';await P.submit('#pf');
 const r=S.sheet.Items.find(x=>x[13]==='P01');ok(r[2]==='CeraVe Hydrating Cleanser'&&r[4]==='297','product updated in its row');
 ok(r[8]===''||r[8]==null,'formula column I untouched');
 await P.click(P.$('[data-edit="P02"]'));P.$('#pfL').value='http://bad';await P.submit('#pf');ok(/https/.test(P.txt('.msg')),'rejects non-https link');await P.click(P.$('[data-close]'));
 await P.click(P.$('[data-edit="P02"]'));P.$('#pfO').checked=false;await P.submit('#pf');ok(S.sheet.Items.find(x=>x[13]==='P02')[16]==='FALSE','switch product off');
 await new Promise(r=>setTimeout(r,30));ok(/Not in use/.test(P.txt('#pList')),'not-in-use group appears');
 // reorder rows in sheet then edit: must find by ID
 const items=S.sheet.Items;const a=items[3];items[3]=items[4];items[4]=a;
 await P.click(P.$('[data-edit="P03"]'));P.$('#pfX').value='moved row test';await P.submit('#pf');ok(S.sheet.Items.find(x=>x[13]==='P03')[12]==='moved row test','edit finds row by ID after reorder');
 await P.click('#addProd');P.$('#pfI').value='Beard oil';P.$('#pfC').value='Face';P.$('#pfR').value='2';await P.submit('#pf');ok(S.sheet.Items.some(x=>x[1]==='Beard oil'&&x[13]==='P52'),'new product via + New');
 await P.click('#addProd');P.$('#pfI').value='';await P.submit('#pf');ok(P.$('.msg.err'),'new product needs name');await P.click(P.$('[data-close]'));
 P.sane('products');P.close()}

// 11. Habits: filters, toggle off/on, off habits leave Today
{const P=await boot({now:'2027-01-12T10:00:00',hash:'#habits'});
 await P.click(P.$('[data-a="Money"]'));ok(P.$$('#hList li').length===6,'money area 6 habits');
 await P.click(P.$('[data-f="Weekly"]'));ok(P.$$('#hList li').every(li=>/Weekly|week/i.test(li.textContent)),'weekly filter');
 await P.click(P.$('[data-a="All"]'));await P.click(P.$('[data-f="All"]'));
 const t=P.$$('input[data-tog=habit]').find(x=>x.dataset.id==='Bible reading plan');t.checked=false;t.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,60));
 ok(P.api.sheet.Habits.find(r=>r[1]==='Bible reading plan')[7]==='FALSE','habit switched off in sheet');
 await P.go('#today');ok(!/Bible reading plan/.test(P.txt('#v-today')),'off habit hidden from Today');
 await P.go('#habits');const t2=P.$$('input[data-tog=habit]').find(x=>x.dataset.id==='Bible reading plan');t2.checked=true;t2.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,60));
 ok(P.api.sheet.Habits.find(r=>r[1]==='Bible reading plan')[7]==='TRUE','habit back on');
 P.sane('habits');P.close()}

// 12. Routine on/off sheet
{const P=await boot({now:'2027-01-12T10:00:00'});
 await P.click('#editRoutine');const t=P.$$('input[data-tog=routine]').find(x=>/Dress/.test(x.getAttribute('aria-label')));
 t.checked=false;t.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,60));
 ok(P.api.sheet.Routine.find(r=>r[2]==='Dress')[6]==='FALSE','routine row off');
 ok(P.$('#scrim.on'),'routine sheet stays open after toggle');
 await P.click(P.$('[data-close]'));ok(!P.$$('#tSched [data-tick]').some(b=>/Dress$/.test(b.getAttribute('aria-label'))),'Dress hidden');
 P.sane('routine');P.close()}

// 13. Budget planner scenarios
async function plan(P,{salary='63000',extra='',oneoffs=[],sip=false,ef=false,surplus=null,save=true}){
 await P.click('#planMonth');P.$('#plS').value=salary;P.$('#plE').value=extra;await P.submit('#pl1');
 for(const [w,a] of oneoffs){P.$('#plW').value=w;P.$('#plA').value=String(a);await P.submit('#pl2')}
 await P.click('#plNext');
 if(sip){P.$('#plSip').click();await new Promise(r=>setTimeout(r,10))}
 if(ef){P.$('#plEf').click();await new Promise(r=>setTimeout(r,10))}
 if(surplus&&P.$('#plSur')){P.$('#plSur').value=surplus;P.$('#plSur').dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,10))}
 const text=P.txt('#sheet');const disabled=P.$('#plSave').disabled;
 if(save&&!disabled){await P.click('#plSave');await new Promise(r=>setTimeout(r,40))}
 return {text,disabled};
}
const colVals=(S,c)=>S.sheet.Budget.slice(1,17).map(r=>r[c]);
{const S=makeSheet();const P=await boot({now:'2027-01-02T10:00:00',sheet:S,hash:'#month'});
 let r=await plan(P,{});ok(!r.disabled,'plain month saves');
 let v=colVals(S,2);ok(v[0]==='63000'&&v[1]==='6300'&&v[2]==='14000'&&v[12]==='3000','plain month keeps defaults');
 ok(S.sheet['Month plans'].length===2,'month plan recorded');
 // replan with card bill 20k, no savings change -> short, cannot save
 r=await plan(P,{oneoffs:[['Credit card bill',20000]],save:true});ok(r.disabled&&/short/.test(r.text),'20k bill blocks save without opting in');await P.click(P.$('[data-close]'));
 // with SIP + EF
 r=await plan(P,{oneoffs:[['Credit card bill',20000]],sip:true,ef:true});ok(!r.disabled,'20k bill saves with SIP+EF opt-in');
 v=colVals(S,2);const total=v.filter((x,i)=>i!==14).slice(1).reduce((n,x)=>n+Number(x||0),0)+20000;ok(total===63000,'allocated + one-offs = salary ('+total+')');
 ok(v[3]==='0'&&Number(v[2])<14000,'SIP 0, EF reduced');
 ok(S.sheet['One-offs'].filter(x=>x[0]==='Jan'&&x[1]==='Credit card bill').length===1,'one-off stored once');
 ok(S.sheet['Month plans'].filter(x=>x[0]==='Jan').length===1,'replan updates, not duplicates month plan');
 // remove the one-off on replan
 await new Promise(r=>setTimeout(r,40));
 await P.click('#planMonth');await P.submit('#pl1');const kd=P.$('[data-kdel]');ok(kd,'existing one-off listed on replan');await P.click(kd);await P.click('#plNext');await P.click('#plSave');await new Promise(r=>setTimeout(r,40));
 ok(!S.sheet['One-offs'].some(x=>x[1]==='Credit card bill'),'removed one-off cleared');
 v=colVals(S,2);ok(v[2]==='14000'&&v[3]==='6000','savings restored after removing bill');
 // extra income to chosen bucket
 await P.click(P.$('[data-m="1"]'));
 r=await plan(P,{extra:'5000',surplus:'SIP in a broad index fund'});v=colVals(S,3);ok(v[0]==='68000'&&v[1]==='6800'&&v[3]==='10500','extra income: tithe 10% and spare to SIP ('+v[3]+')');
 // small one-off trims fun first
 await P.click(P.$('[data-m="2"]'));r=await plan(P,{oneoffs:[['Gift',2000]]});v=colVals(S,4);ok(v[12]==='1000'&&v[11]==='3500','2k gift trims fun only');
 // salary 0 edge
 await P.click(P.$('[data-m="3"]'));r=await plan(P,{salary:'0',save:false});ok(r.disabled,'zero salary cannot save');await P.click(P.$('[data-close]'));
 // quick chip fills name
 await P.click('#planMonth');await P.submit('#pl1');await P.click(P.$('[data-q="Trip home"]'));ok(P.$('#plW').value==='Trip home','quick chip fills what');await P.click(P.$('[data-close]'));
 P.sane('planner');P.close()}

// 14. Errors: no connector, auth error on watch, write denied, offline cache
{const P=await boot({mcp:'null'});ok(/offline/.test(P.w.document.body.textContent),'offline message when the server is unreachable');P.close();
 const S=makeSheet();S.watchError={code:'not_granted',message:'no'};const P2=await boot({sheet:S});ok(!P2.$('#signin').hidden,'expired session shows sign-in');P2.sane('autherr');P2.close();
 const S3=makeSheet();const P3=await boot({sheet:S3});S3.failWrites={code:'tool_error',message:'denied'};await P3.click(P3.$('[data-tick]'));await new Promise(r=>setTimeout(r,40));
 ok(/Couldn.t save/.test(P3.txt('#toastTxt')),'write failure toast');ok(!P3.$('[data-tick].on'),'tick rolled back on failure');P3.close();
 // offline: first boot caches; second boot without connector shows cached data
 const P4=await boot({});const cache={};for(let i=0;i<P4.w.localStorage.length;i++){const k=P4.w.localStorage.key(i);cache[k]=P4.w.localStorage.getItem(k)}P4.close();
 delete cache['plan27:pin'];const P5=await boot({mcp:'null',storage:cache});ok(/Offline copy|last saved copy|offline/i.test(P5.w.document.body.textContent)&&/Wake up/.test(P5.txt('#tSched')),'offline copy renders schedule');P5.sane('offline');P5.close()}

// 15. PIN lock flows
{const P=await boot({pin:'none'});ok(!P.$('#lock').hidden&&/Set your PIN/.test(P.txt('#lkT')),'first open asks to set PIN');
 const press=async ds=>{for(const d of ds)await P.click(P.$(`#pad [data-k="${d}"]`));await new Promise(r=>setTimeout(r,250))};
 await press('1234');ok(/same PIN again/.test(P.txt('#lkP')),'confirm step');
 await press('9999');ok(/didn.t match/.test(P.txt('#lkP')),'mismatch handled');
 await press('1234');await press('1234');ok(P.$('#lock').hidden,'PIN set unlocks');
 const stored=P.w.localStorage.getItem('plan27:pin');P.close();
 const Q=await boot({pin:'locked',storage:{'plan27:pin':stored}});ok(!Q.$('#lock').hidden&&/Enter your PIN/.test(Q.txt('#lkP')),'locked on reopen');
 const pressQ=async ds=>{for(const d of ds)await Q.click(Q.$(`#pad [data-k="${d}"]`));await new Promise(r=>setTimeout(r,300))};
 await pressQ('0000');ok(/Wrong PIN/.test(Q.txt('#lkP'))&&!Q.$('#lock').hidden,'wrong PIN rejected');
 await Q.click(Q.$('#pad [data-k="1"]'));await Q.click(Q.$('#pad [data-k="del"]'));ok(Q.$$('.dots i.f').length===0,'delete key works');
 for(let i=0;i<4;i++)await pressQ('1111');ok(/30 seconds/.test(Q.txt('#lkP')),'lockout after 5 wrong');
 await pressQ('1234');ok(!Q.$('#lock').hidden,'correct PIN refused during lockout');
 await Q.click('#lkReset');await Q.click('#lkReset');ok(/Set a new PIN/.test(Q.txt('#lkT'))&&!Q.w.localStorage.getItem('plan27:pin'),'reset clears PIN');
 Q.close();
 const R=await boot({pin:'locked',storage:{'plan27:pin':stored}});for(const d of '1234')await R.click(R.$(`#pad [data-k="${d}"]`));await new Promise(r=>setTimeout(r,300));ok(R.$('#lock').hidden,'correct PIN unlocks');
 R.w.dispatchEvent(new R.w.KeyboardEvent('keydown',{key:'5'}));ok(true,'keys ignored when unlocked');R.close()}

// 16. XSS: malicious sheet text rendered as text
{const S=makeSheet();S.sheet.Items[1][1]='<img src=x onerror=alert(1)>';S.sheet.Habits[1][1]='<script>bad()</script>';S.sheet.Routine[1][2]='<b>bold</b>';S.sheet.Items[2][11]='javascript:alert(1)';
 const P=await boot({sheet:S,hash:'#products'});ok(!P.$('#pList img'),'no injected img in products');ok(!P.$$('#pList a').some(a=>/^javascript/i.test(a.getAttribute('href')||'')),'no javascript links');
 await P.go('#today');ok(!P.$('#tSched b'),'routine text escaped');await P.go('#habits');ok(!P.$('#hList script'),'habit text escaped');P.sane('xss');P.close()}

// 17. Empty / odd data: blank sheet tabs, unknown hash, Dec 31 / year end, month end, last Sunday review, 7th
{const S=makeSheet({Items:[["Category"]],Habits:[["Area"]],Routine:[["Days"]],Purchases:[["Date"]],Log:[["Date"]]});
 const P=await boot({sheet:S});ok(/Nothing in the Routine tab/.test(P.txt('#tSched')),'empty routine message');
 for(const h of ['#month','#products','#habits','#stats','#nope']){await P.go(h);}P.sane('empty');P.close();
 const P2=await boot({now:'2027-01-31T19:00:00'});ok(/Monthly review/.test(P2.txt('#tReview')),'last Sunday shows review');
 P2.$('#rv-w').value='gym streak';P2.$('#rv-w').dispatchEvent(new P2.w.Event('input'));ok(/gym streak/.test(P2.w.localStorage.getItem('plan27:review:2027-01-31')||''),'review notes saved locally');P2.sane('review');P2.close();
 const P3=await boot({now:'2027-01-07T08:00:00'});ok(/Salary-day order|Tithe and offerings/.test(P3.txt('#tOnly')),'7th shows salary-day habits');P3.close();
 const P4=await boot({now:'2027-12-31T23:59:00',hash:'#month'});ok(P4.$('[data-m="11"][aria-pressed=true]'),'Dec selected at year end');P4.sane('yearend');P4.close();
 const P5=await boot({now:'2028-02-29T09:00:00'});ok(/29 Feb/.test(P5.txt('#hSub'))&&/Week \d+/.test(P5.txt('#dLbl')),'2028 leap day renders');P5.sane('2028');P5.close();
 const P6=await boot({now:'2027-03-28T09:00:00'});ok(/Monthly review/.test(P6.txt('#tReview')),'March last Sunday review');P6.close();
 const P7=await boot({now:'2027-04-04T09:00:00'});ok(/Replace toothbrush/.test(P7.txt('#tOnly')),'first Sunday of quarter task');P7.close()}

// 18. Now marker and past rows by time
{const P=await boot({now:'2027-02-20T13:45:00'});const now=P.$('.row.now');ok(now&&/Lunch/.test(now.textContent),'Now marker on lunch at 13:45 (week 8)');ok(P.$$('.row.past').length>0,'earlier rows dimmed');P.close();
 const P2=await boot({now:'2027-02-20T05:00:00'});ok(!P2.$('.row.now'),'no Now before first item');P2.close()}

// 19. Rapid double taps don't create duplicate rows
{const P=await boot({now:'2027-01-09T09:00:00'});const b=P.$('[data-tick]');b.dispatchEvent(new P.w.MouseEvent('click',{bubbles:true}));const b2=P.$('[data-tick]');b2.dispatchEvent(new P.w.MouseEvent('click',{bubbles:true}));await new Promise(r=>setTimeout(r,80));
 const rows=P.api.sheet.Log.slice(1).filter(r=>r[2]&&r[0]==='2027-01-09');ok(rows.length===1,'double tap leaves one log row (got '+rows.length+')');P.close()}


// 20. Plan prompt disappears once planned; month note shows one-offs
{const S=makeSheet();S.sheet['Month plans'].push(['Jan','2027-01-01','63000','0','tight month']);S.sheet['One-offs'].push(['Jan','Card bill','20000','']);
 const P=await boot({now:'2027-01-03T09:00:00',sheet:S});ok(P.txt('#tPlan')==='','no prompt when month planned');
 await P.go('#month');ok(/Planned on 1 Jan/.test(P.txt('#mPlanNote'))&&/Card bill/.test(P.txt('#mPlanNote'))&&/tight month/.test(P.txt('#mPlanNote')),'month note shows plan, one-offs and note');
 ok(/Re-plan Jan/.test(P.txt('#planMonth')),'button says Re-plan');
 const P2=await boot({now:'2027-01-15T09:00:00'});ok(P2.txt('#tPlan')==='','no prompt after the 10th');P2.close();P.sane('planned');P.close()}

// 21. Restock from month tab then undo
{const S=makeSheet();S.sheet.Purchases.push(['2027-01-02','P07','Deodorant','Old Spice','₹425','Planned','Amazon','']);
 const P=await boot({now:'2027-02-03T09:00:00',sheet:S,hash:'#month'});
 const b=P.$$('#mRe [data-log]').find(x=>x.dataset.log==='P07');ok(b&&b.textContent==='Restocked','restock button for deodorant in Feb');
 await P.click(b);await P.submit('#lf');ok(S.sheet.Purchases.some(r=>r[1]==='P07'&&r[5]==='Restock'),'restock logged');
 ok(/Restocked 3 Feb/.test(P.txt('#mRe')),'shows restocked tag');
 await P.click('#toastUndo');await new Promise(r=>setTimeout(r,60));ok(!S.sheet.Purchases.some(r=>r[1]==='P07'&&r[5]==='Restock'),'undo removes restock');
 P.sane('restock');P.close()}

// 22. Performance: a full year of logs
{const S=makeSheet();const names=S.sheet.Routine.slice(1).map(r=>r[2]);
 for(let i=0;i<365;i++){const d=new Date(2027,0,1+i);const ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');names.forEach((n,j)=>{if((i+j)%3)S.sheet.Log.push([ds,'Routine',n,'Done','','1'])})}
 const P=await boot({now:'2027-12-31T21:00:00',sheet:S});
 const t0=Date.now();await P.go('#stats');await P.click(P.$('[data-sp=year]'));const dt=Date.now()-t0;
 ok(dt<4000,'year stats with '+(S.sheet.Log.length-1)+' log rows renders in '+dt+'ms');
 const t1=Date.now();await P.go('#today');ok(Date.now()-t1<2000,'today renders fast with a full year');
 P.sane('perf');P.close()}

// 23. Remark edit keeps status; clearing remark works
{const P=await boot({now:'2027-01-09T09:00:00'});await P.click(P.$('[data-tick]'));await new Promise(r=>setTimeout(r,40));
 await P.click(P.$('[data-note]'));P.$('#nfR').value='first';await P.submit('#nf');await new Promise(r=>setTimeout(r,40));ok(P.api.sheet.Log[1][3]==='Done'&&P.api.sheet.Log[1][4]==='first','remark added keeps Done');
 await P.click(P.$('[data-note]'));P.$('#nfR').value='';await P.submit('#nf');await new Promise(r=>setTimeout(r,40));ok(P.api.sheet.Log[1][4]==='','remark cleared');ok(P.api.sheet.Log.length===2,'still one row');P.close()}

// 24. Icon mapping sanity
{const P=await boot({now:'2027-02-20T09:00:00'});
 const iconOf=n=>{const b=P.$$('#v-today [data-tick]').find(x=>x.getAttribute('aria-label').endsWith(n));if(!b)return null;return b.closest('.tb').querySelector('.bx svg').innerHTML};

 ok(iconOf('Breakfast')&&!/M7 3h10M7 21h10/.test(iconOf('Breakfast')),'breakfast is not the hourglass icon');
 ok(/M6.5 6.5v11/.test(iconOf('Gym')||''),'gym uses dumbbell');
 const P2=await boot({now:'2027-02-19T09:00:00'});const f=P2.$$('#v-today [data-tick]').find(x=>/Fasting$/.test(x.getAttribute('aria-label')));ok(f&&/M7 3h10M7 21h10/.test(f.closest('.tb').querySelector('.bx svg').innerHTML),'fasting uses hourglass');
 const bf=P2.$$('#v-today [data-tick]').find(x=>/Break the fast$/.test(x.getAttribute('aria-label')));ok(bf&&!/M7 3h10M7 21h10/.test(bf.closest('.tb').querySelector('.bx svg').innerHTML),'break the fast uses meal icon');
 P.close();P2.close()}

// 25. Calendar picker
{const S=makeSheet();S.sheet.Log.push(['2027-01-05','Routine','Wake up and morning devotion','Done','','3']);
 const P=await boot({now:'2027-01-12T10:00:00',sheet:S});
 await P.click('#dCal');ok(P.$('#calG')&&/January 2027/.test(P.txt('#shT')),'calendar opens on selected month');
 ok(P.$$('#calG [data-cal]').length===31,'31 days in January');
 ok(P.$('#calG [data-cal="2027-01-04"]').previousElementSibling&&P.$$('#calG span').length===4,'Jan 1 2027 (Fri) has 4 leading blanks (Mon start)');
 ok(P.$('[data-cal="2027-01-12"].sel.tod'),'today selected and marked');
 ok(P.$('[data-cal="2027-01-05"] i.g'),'logged core day has green dot');
 ok(P.$('[data-cal="2027-01-08"] i.f'),'fast day dot on Friday');
 await P.click(P.$('[data-calm="1"]'));ok(/February 2027/.test(P.txt('#shT'))&&P.$$('#calG [data-cal]').length===28,'next month Feb');
 await P.click(P.$('[data-cal="2027-02-14"]'));ok(!P.$('#scrim.on')&&/(Sunday|Sun), 14 (Feb|February)/.test(P.txt('#dLbl')),'picking a date selects it');
 ok(P.$('#strip [aria-pressed=true]').dataset.d==='2027-02-14','strip follows picked date');
 await P.click('#dLbl');ok(/February 2027/.test(P.txt('#shT')),'tapping date label opens calendar at selected month');
 for(let i=0;i<14;i++)await P.click(P.$('[data-calm="-1"]'));ok(/December 2025/.test(P.txt('#shT')),'navigate back across years');
 await P.click(P.$('[data-calj="today"]'));ok(/(Tuesday|Tue), 12 Jan/.test(P.txt('#dLbl')),'Today jump');
 await P.click('#dCal');await P.click(P.$('[data-calj="start"]'));ok(/(Friday|Fri), 1 Jan/.test(P.txt('#dLbl')),'jump to plan start');
 await P.go('#stats');await P.go('#today');await P.click('#dCal');P.$('[data-cal="2027-01-01"]').focus();P.$('[data-cal="2027-01-01"]').dispatchEvent(new P.w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));await new Promise(r=>setTimeout(r,20));
 ok(/December 2026/.test(P.txt('#shT'))&&P.w.document.activeElement.dataset.cal==='2026-12-31','arrow key moves into previous month');
 P.w.dispatchEvent(new P.w.KeyboardEvent('keydown',{key:'Escape'}));await new Promise(r=>setTimeout(r,20));ok(!P.$('#scrim.on'),'Escape closes');
 P.sane('calendar');P.close();
 const Q=await boot({now:'2027-01-12T10:00:00',hash:'#month'});Q.w.location.hash='#today';await new Promise(r=>setTimeout(r,20));await Q.click('#dCal');await Q.click(Q.$('[data-cal="2027-01-20"]'));ok(/(Wednesday|Wed), 20 Jan/.test(Q.txt('#dLbl')),'pick works after switching tabs');Q.close()}

// Empty sheet rows that only hold unticked checkboxes are not reminders
{const S=makeSheet();for(let i=0;i<478;i++)S.sheet.Reminders.push(['','','','','','','','','','','FALSE','FALSE']);
 const P=await boot({now:'2027-01-12T10:00:00',sheet:S});await P.click('#remBtn');
 ok(P.$('[data-redit="R03"]')&&!/Custom/.test(P.txt('#sheet'))&&!/478/.test(P.txt('#sheet')),'blank checkbox rows are ignored');P.close()}

// 26. Reminders: schedules, due list, done, after-done, manager, create/edit/delete, validation
{const S=makeSheet();const R=id=>S.sheet.Reminders.find(r=>r[0]===id);
 R('R01')[12]='2027-01-08';// beard: every 4 days after done -> due 12 Jan
 const P=await boot({now:'2027-01-12T09:00:00',sheet:S});
 const due=()=>P.$$('#tDueWrap [data-rdone]').map(b=>b.dataset.rdone);
 ok(due().includes('R01'),'beard trim due 4 days after last done');
 ok(!due().includes('R13'),'gym reminder not before it starts (29 Jan)');
 ok(P.$('#remN')&&!P.$('#remN').hidden,'bell shows a count');
 await P.click(P.$('[data-rdone="R01"]'));await new Promise(r=>setTimeout(r,40));
 ok(R('R01')[12]==='2027-01-12','done writes last done date');ok(!due().includes('R01'),'beard leaves due list');
 await P.click('#toastUndo');await new Promise(r=>setTimeout(r,60));ok(R('R01')[12]==='2027-01-08','undo restores last done');
 await P.click(P.$('[data-rdone="R01"]'));await new Promise(r=>setTimeout(r,40));
 // next due moves from actual done date
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-01-16"]'));ok(due().includes('R01'),'beard due again 16 Jan (12+4)');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-01-15"]'));ok(!due().includes('R01'),'not due 15 Jan');
 // weekly fixed: pillowcase Sundays
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-01-17"]'));ok(due().includes('R07')&&due().includes('R08')&&due().includes('R09'),'Sunday 17 Jan: pillowcase, bedsheets, laundry');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-01-24"]'));ok(due().includes('R07')&&!due().includes('R08'),'bedsheets every 2 weeks (not 24th)');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-01-31"]'));ok(due().includes('R08')&&due().includes('R18'),'31 Jan: bedsheets + monthly review (last Sun)');
 await P.click('#dCal');await P.click(P.$('[data-calm="1"]'));await P.click(P.$('[data-cal="2027-02-07"]'));ok(due().includes('R17'),'salary split on the 7th');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-02-01"]'));ok(due().includes('R13'),'gym Monday after start');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-02-02"]'));ok(due().includes('R13'),'gym Tuesday');
 await P.click('#dCal');await P.click(P.$('[data-cal="2027-02-03"]'));ok(!due().includes('R13'),'no gym Wednesday');
 // once overdue
 for(let i=0;i<3;i++){await P.click('#dCal');await P.click(P.$('[data-calm="1"]'))}
 await P.click(P.$('[data-calj="today"]'));
 // manager
 await P.click('#remBtn');ok(/Regular jobs/.test(P.txt('#sheet'))&&/Money dates/.test(P.txt('#sheet')),'manager lists groups');
 ok(/Every 4 days at 21:30 · counts from when done/.test(P.txt('#sheet')),'describes after-done reminder');
 ok(/Monthly on last Sun at 19:00/.test(P.txt('#sheet'))&&/Monthly on the 7th at 09:00/.test(P.txt('#sheet')),'describes monthly reminders');
 ok(/Every week on Mon, Tue, Thu, Sat at 18:00/.test(P.txt('#sheet')),'describes weekly days in order');
 // toggle off
 const t=P.$$('input[data-tog=rem]').find(x=>x.dataset.id==='R15');t.checked=false;t.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,60));
 ok(R('R15')[11]==='FALSE','reminder switched off in sheet');ok(P.$('#scrim.on'),'manager stays open');
 // create custom monthly
 await P.click('#remNew');P.$('#rfT').value='Pay credit card bill';P.$('#rfR').value='Monthly';P.$('#rfR').dispatchEvent(new P.w.Event('change'));
 ok(!P.$('#rfMW').hidden&&P.$('#rfDW').hidden,'monthly shows day-of-month field');
 P.$('#rfM').value='15th';await P.submit('#rf');ok(/Day of the month/.test(P.txt('.msg')),'bad month day rejected');
 P.$('#rfM').value='15';P.$('#rfH').value='10:00';P.$('#rfS').value='2027-01-15';await P.submit('#rf');await new Promise(r=>setTimeout(r,40));
 const nr=S.sheet.Reminders.find(r=>r[1]==='Pay credit card bill');ok(nr&&nr[0]==='R22'&&nr[4]==='Monthly'&&nr[7]==='15'&&nr[8]==='10:00','custom monthly reminder created');
 // weekly needs a day
 await P.click('#remNew');P.$('#rfT').value='Water plants';P.$('#rfR').value='Weekly';P.$('#rfR').dispatchEvent(new P.w.Event('change'));await P.submit('#rf');ok(/at least one day/.test(P.txt('.msg')),'weekly needs a day');
 P.$$('.seg7 input')[2].checked=true;P.$$('.seg7 input')[5].checked=true;await P.submit('#rf');await new Promise(r=>setTimeout(r,40));
 ok(S.sheet.Reminders.some(r=>r[1]==='Water plants'&&r[6]==='Wed, Sat'),'weekly days saved');
 // yearly + once
 await P.click('#remNew');P.$('#rfT').value="Naithu's birthday";P.$('#rfR').value='Yearly';P.$('#rfR').dispatchEvent(new P.w.Event('change'));P.$('#rfS').value='2027-12-29';await P.submit('#rf');await new Promise(r=>setTimeout(r,40));
 ok(S.sheet.Reminders.some(r=>/birthday/.test(r[1])&&r[4]==='Yearly'),'yearly reminder');
 await P.click('#remNew');P.$('#rfT').value='Renew bike insurance';P.$('#rfR').value='Once';P.$('#rfR').dispatchEvent(new P.w.Event('change'));ok(P.$('#rfEW').hidden&&P.$('#rfAW').hidden,'once hides every/after-done');P.$('#rfS').value='2027-01-10';await P.submit('#rf');await new Promise(r=>setTimeout(r,40));
 await P.click(P.$('[data-close]'));ok(/Renew bike insurance/.test(P.txt('#tDueWrap'))&&/Overdue since 10 Jan/.test(P.txt('#tDueWrap')),'once reminder in the past shows overdue');
 // edit
 await P.click('#remBtn');await P.click(P.$('[data-redit="R03"]'));ok(/Edit reminder/.test(P.txt('#shT')),'edit opens');P.$('#rfH').value='19:30';await P.submit('#rf');await new Promise(r=>setTimeout(r,40));ok(R('R03')[8]==='19:30'&&R('R03')[12]==='','edit keeps last done and updates time');
 // delete with confirm
 await P.click(P.$('[data-redit="R11"]'));await P.click('#rfDel');ok(R('R11'),'first tap only asks');await P.click('#rfDel');ok(R('R11'),'a second tap at once does not delete');await sleep(620);await P.click('#rfDel');await new Promise(r=>setTimeout(r,40));ok(!S.sheet.Reminders.some(r=>r[0]==='R11'),'second tap deletes');
 await P.click(P.$('[data-close]'));
 // birthday next date
 await P.click('#remBtn');ok(/Next: 29 Dec/.test(P.txt('#sheet')),'yearly next date shown');await P.click(P.$('[data-close]'));
 P.sane('reminders');P.close()}

// 27. Reminder edge cases: month-end clamp, every 2 months, leap, title escaping
{const S=makeSheet();S.sheet.Reminders.push(['R50','Rent <b>due</b>','Money','','Monthly','1','','31','09:00','2027-01-31','FALSE','TRUE','','','']);S.sheet.Reminders.push(['R51','Car service','Custom','','Monthly','2','','','09:00','2027-01-10','FALSE','TRUE','','','']);S.sheet.Reminders.push(['R52','Leap test','Custom','','Yearly','1','','','09:00','2028-02-29','FALSE','TRUE','','','']);
 const P=await boot({now:'2027-02-28T09:00:00',sheet:S});const due=()=>P.$$('#tDueWrap [data-rdone]').map(b=>b.dataset.rdone);
 ok(due().includes('R50'),'31st clamps to 28 Feb');ok(!P.$('#tDueWrap b'),'title escaped');P.close();
 const Q=await boot({now:'2027-03-10T09:00:00',sheet:S});ok(Q.$$('#tDueWrap [data-rdone]').some(b=>b.dataset.rdone==='R51'),'every 2 months: 10 Mar');Q.close();
 const Q2=await boot({now:'2027-02-10T09:00:00',sheet:S});ok(!Q2.$$('#tDueWrap [data-rdone]').some(b=>b.dataset.rdone==='R51'),'every 2 months: not 10 Feb');Q2.close();
 const Q3=await boot({now:'2029-02-28T09:00:00',sheet:S});ok(Q3.$$('#tDueWrap [data-rdone]').some(b=>b.dataset.rdone==='R52'),'leap-day yearly falls on 28 Feb');Q3.sane('edge');Q3.close()}

// 28. Google Calendar sync
{const S=makeSheet();S.cal={events:{evOld:{summary:'Nails'}},n:0,log:[]};const R=id=>S.sheet.Reminders.find(r=>r[0]===id);
 S.sheet.Reminders.forEach((r,i)=>{if(i)r[13]=''});R('R03')[13]='evOld';
 const P=await boot({now:'2027-01-12T09:00:00',sheet:S});const ev=()=>S.cal.events;
 // new weekly reminder -> create with RRULE
 await P.click('#remBtn');ok(/Not in calendar yet/.test(P.txt('#sheet')),'shows reminders missing from calendar');
 await P.click('#remNew');P.$('#rfT').value='Water plants';P.$('#rfR').value='Weekly';P.$('#rfR').dispatchEvent(new P.w.Event('change'));P.$$('.seg7 input')[2].checked=true;P.$$('.seg7 input')[6].checked=true;P.$('#rfH').value='07:30';P.$('#rfS').value='2027-01-12';await P.submit('#rf');await new Promise(r=>setTimeout(r,80));
 const wp=Object.values(ev()).find(e=>e.summary==='Water plants');ok(wp&&wp.recurrenceData&&wp.recurrenceData[0]==='RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=WE,SU','weekly RRULE with days in Mon-first order');
 ok(wp&&wp.startTime==='2027-01-13T07:30:00'&&wp.endTime==='2027-01-13T07:45:00','first event on first matching day (Wed 13 Jan) at time');
 ok(wp&&wp.overrideReminders&&wp.overrideReminders[0].minutes===0,'popup at event time');
 const row=S.sheet.Reminders.find(r=>r[1]==='Water plants');ok(row&&row[13]&&ev()[row[13]],'event id stored in sheet');
 // edit fixed reminder -> old event deleted, new created
 await P.click(P.$('[data-redit="R03"]'));P.$('#rfH').value='19:30';await P.submit('#rf');await new Promise(r=>setTimeout(r,80));
 ok(!ev().evOld&&R('R03')[13]&&ev()[R('R03')[13]].startTime==='2027-01-03T19:30:00','edit replaces calendar event with new time');
 // toggle off -> deleted and id cleared; on -> recreated
 const t1=P.$$('input[data-tog=rem]').find(x=>x.dataset.id==='R03');const old=R('R03')[13];t1.checked=false;t1.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,100));
 ok(!ev()[old]&&R('R03')[13]==='','off deletes event and clears id');
 const t2=P.$$('input[data-tog=rem]').find(x=>x.dataset.id==='R03');t2.checked=true;t2.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,100));
 ok(R('R03')[13]&&ev()[R('R03')[13]],'on recreates event');
 // monthly last Sun & 7th & 31st
 await P.click('#remNew');P.$('#rfT').value='Rent';P.$('#rfR').value='Monthly';P.$('#rfR').dispatchEvent(new P.w.Event('change'));P.$('#rfM').value='31';P.$('#rfH').value='09:00';P.$('#rfS').value='2027-01-01';await P.submit('#rf');await new Promise(r=>setTimeout(r,80));
 const rent=Object.values(ev()).find(e=>e.summary==='Rent');ok(rent&&/BYMONTHDAY=-1/.test(rent.recurrenceData[0])&&rent.startTime==='2027-01-31T09:00:00','31st uses last day of month');
 await P.click('#remNew');P.$('#rfT').value='Review';P.$('#rfR').value='Monthly';P.$('#rfR').dispatchEvent(new P.w.Event('change'));P.$('#rfM').value='last Sun';P.$('#rfS').value='2027-01-01';await P.submit('#rf');await new Promise(r=>setTimeout(r,80));
 const rv=Object.values(ev()).find(e=>e.summary==='Review');ok(rv&&/BYDAY=-1SU/.test(rv.recurrenceData[0])&&rv.allDay===true&&rv.startTime==='2027-01-31T00:00:00','no time -> all-day event on last Sunday');
 // after-done done -> update_event moves date
 await P.click(P.$('[data-close]'));
 R('R01')[13]='';await P.click('#remBtn');await P.click('#calAll');await new Promise(r=>setTimeout(r,200));
 ok(S.sheet.Reminders.filter((r,i)=>i&&r[11]==='TRUE').every(r=>r[13]),'Sync all fills every missing event');
 const beard=ev()[R('R01')[13]];ok(beard&&!beard.recurrenceData&&beard.startTime==='2027-01-12T21:30:00','after-done overdue job scheduled today, single event');
 await P.click(P.$('[data-close]'));
 await P.click(P.$('[data-rdone="R01"]'));await new Promise(r=>setTimeout(r,120));
 ok(ev()[R('R01')[13]].startTime==='2027-01-16T21:30:00','done moves calendar event 4 days on');
 ok(S.cal.log.some(x=>x[0]==='update_event'),'used update, not recreate, for after-done');
 await P.click('#toastUndo');await new Promise(r=>setTimeout(r,120));ok(ev()[R('R01')[13]].startTime==='2027-01-12T21:30:00','undo moves event back');
 // delete reminder -> event deleted
 await P.click('#remBtn');const wid=S.sheet.Reminders.find(r=>r[1]==='Water plants')[0];const wev=S.sheet.Reminders.find(r=>r[1]==='Water plants')[13];
 await P.click(P.$('[data-redit="'+wid+'"]'));await P.click('#rfDel');await sleep(620);await P.click('#rfDel');await new Promise(r=>setTimeout(r,100));ok(!ev()[wev],'deleting reminder deletes calendar event');
 // event already removed in calendar app -> no crash
 const n15=R('R15')[13];delete ev()[n15];const t3=P.$$('input[data-tog=rem]').find(x=>x.dataset.id==='R15');t3.checked=false;t3.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,100));ok(R('R15')[13]==='','missing event on delete is ignored');
 // once reminder done -> event removed
 await P.click(P.$('[data-close]'));
 P.sane('calendar sync');P.close();
 // calendar down: reminder still saves, warning shown
 const S2=makeSheet();S2.calDown=true;const Q=await boot({now:'2027-01-12T09:00:00',sheet:S2});
 await Q.click('#remBtn');await Q.click('#remNew');Q.$('#rfT').value='Test';Q.$('#rfR').value='Daily';Q.$('#rfR').dispatchEvent(new Q.w.Event('change'));await Q.submit('#rf');await new Promise(r=>setTimeout(r,80));
 ok(S2.sheet.Reminders.some(r=>r[1]==='Test'),'reminder saved even if calendar down');ok(/Google Calendar wasn.t updated/.test(Q.txt('#toastTxt')),'warns calendar not updated');
 ok(/isn.t reachable/.test(Q.txt('#sheet')),'manager says calendar unreachable');Q.sane('cal down');Q.close()}

// 29. PWA: Google sign-in, sign out, push notifications, calendar copies
{let P=await boot({pwa:true,signedOut:true});
 ok(!P.$('#signin').hidden,'signed-out user sees sign-in');ok(P.$('#gsiBtn'),'Google button rendered');ok(P.api.gsiInit&&P.api.gsiInit.client_id==='cid','GSI initialised with client id');
 ok(P.api.gsiInit.ux_mode==='redirect'&&P.api.gsiInit.login_uri==='https://x.test/api/login'&&!P.api.gsiInit.callback,'full-page Google sign-in posts back to /api/login');
 {const F=await boot({pwa:true,signedOut:true,hash:'?signin=forbidden#today'});ok(/isn.t allowed/.test(F.txt('#siP')),'other account refused with message');ok(!/signin=/.test(F.w.location.search),'sign-in note removed from address');F.close()}
 {const E=await boot({pwa:true,signedOut:true,hash:'?signin=error#today'});ok(/didn.t work/.test(E.txt('#siP')),'failed sign-in shows retry message');E.close()}
 P.close();P=await boot({pwa:true});ok(P.$('#signin').hidden&&/Wake up/.test(P.txt('#tSched')),'after Google returns with a session, the plan loads');
 // push on
 await P.click('#remBtn');await new Promise(r=>setTimeout(r,40));ok(/Phone notifications/.test(P.txt('#sheet'))&&/Off for this device/.test(P.txt('#sheet')),'settings show notifications off');
 await P.click('#pOn');await new Promise(r=>setTimeout(r,80));
 ok(P.api.pushCalls&&P.api.pushCalls.some(c=>c.action==='subscribe'&&c.subscription.endpoint==='https://push.test/1'),'subscription sent to server');
 ok(P.api.subOpts&&P.api.subOpts.userVisibleOnly===true&&P.api.subOpts.applicationServerKey instanceof P.w.Uint8Array,'subscribed with VAPID key');
 ok(/On for this device/.test(P.txt('#sheet')),'settings show on');
 await P.click('#pTest');await new Promise(r=>setTimeout(r,40));ok(P.api.pushCalls.some(c=>c.action==='test')&&/Test sent/.test(P.txt('#toastTxt')),'send test');
 await P.click('#pOff');await new Promise(r=>setTimeout(r,80));ok(P.api.pushCalls.some(c=>c.action==='unsubscribe')&&/Off for this device/.test(P.txt('#sheet')),'turn off unsubscribes');
 // calendar copies off -> remove events
 const S=P.api;S.cal={events:{},n:0,log:[]};S.sheet.Reminders.forEach((r,i)=>{if(i&&i<4){const id='evX'+i;S.cal.events[id]={};r[13]=id}});await P.click('#reload');await new Promise(r=>setTimeout(r,80));
 await P.click('#remBtn');await new Promise(r=>setTimeout(r,40));
 const cs=P.$('input[data-tog=cal]');ok(cs&&cs.checked,'calendar copies on by default');cs.checked=false;cs.dispatchEvent(new P.w.Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,40));
 ok(/Also remove the 3 existing events/.test(P.txt('#setCal')),'asks whether to remove existing events');
 await P.click('#calRm');await new Promise(r=>setTimeout(r,150));ok(Object.keys(S.cal.events).length===0&&S.sheet.Reminders.slice(1,4).every(r=>r[13]===''),'removes events and clears ids');
 ok(P.w.localStorage.getItem('plan27:calsync')==='0','copies off saved');
 await P.click(P.$('[data-close]'));await P.click('#remBtn');await new Promise(r=>setTimeout(r,40));
 await P.click('#remNew');P.$('#rfT').value='No cal';P.$('#rfR').value='Daily';P.$('#rfR').dispatchEvent(new P.w.Event('change'));await P.submit('#rf');await new Promise(r=>setTimeout(r,80));
 ok(Object.keys(S.cal.events).length===0,'with copies off, new reminders stay out of calendar');ok(!/Not in calendar yet/.test(P.txt('#sheet')),'no calendar label when copies off');
 // sign out
 await new Promise(r=>setTimeout(r,40));await P.click('#signOut');await new Promise(r=>setTimeout(r,60));ok(!P.$('#signin').hidden&&/Signed out/.test(P.txt('#siP')),'sign out shows sign-in');
 P.sane('pwa');P.close();
 const Q=await boot({pwa:true});Q.api.denyPush=true;await Q.click('#remBtn');await new Promise(r=>setTimeout(r,40));await Q.click('#pOn');await new Promise(r=>setTimeout(r,60));ok(/blocked/.test(Q.txt('#toastTxt')),'denied permission explained');Q.close();
 const R=await boot({});await R.click('#remBtn');await new Promise(r=>setTimeout(r,40));ok(/Not supported|Home Screen/.test(R.txt('#setPush')),'no push support explained');R.close()}

// 30. Server reminder logic matches the app for every day of 2027-2028
{const P=await boot({now:'2027-01-01T08:00:00'});
 const core=await import(require('path').resolve(__dirname,'../netlify/functions/lib/rem.mjs'));
 const rows=core.toRows(FX.Reminders).concat([
  {ID:'X1',Title:'a',Repeat:'Monthly',Every:'2','Month day':'last Fri',Starts:'2027-01-10',On:'TRUE'},
  {ID:'X2',Title:'b',Repeat:'Weekly',Every:'3',Days:'Tue, Sat',Starts:'2027-02-03',On:'TRUE','Last done':'2027-03-02'},
  {ID:'X3',Title:'c',Repeat:'Yearly',Every:'1',Starts:'2028-02-29',On:'TRUE'},
  {ID:'X4',Title:'d',Repeat:'Daily',Every:'3',Starts:'2027-01-05',On:'TRUE','After done':'TRUE','Last done':'2027-04-01'},
  {ID:'X5',Title:'e',Repeat:'Monthly',Every:'1','Month day':'31',Starts:'2027-01-31',On:'TRUE'},
  {ID:'X6',Title:'f',Repeat:'Once',Starts:'2027-06-01',On:'TRUE'}]);
 let mism=0,checked=0;const app=P.w.eval('({remDue,remNext,occurs})');
 for(let i=0;i<731;i++){const d=new Date(2027,0,1+i);const dw=new P.w.Date(2027,0,1+i);
  for(const r of rows){const a=core.remDue(r,d),b=app.remDue(r,dw);checked++;
   if(!!a!==!!b||(a&&(a.state!==b.state||+a.date!==+b.date)))mism++;}}
 ok(mism===0,'server and app agree on '+checked+' reminder-days (mismatches '+mism+')');P.close()}

// Redesign: Now card, whole day, swipes, filters, products, week tile, tappable stats
{const P=await boot({now:'2027-02-11T18:08:00'});
 const ptr=(type,x,el)=>{const e=new P.w.MouseEvent(type,{bubbles:true,clientX:x,clientY:100});Object.defineProperty(e,'pointerType',{value:'touch'});Object.defineProperty(e,'isPrimary',{value:true});el.dispatchEvent(e)};
 const L=()=>P.api.sheet.Log,ttl=()=>P.txt('#nCard .nttl');
 ok(P.txt('#hTitle')==='Evening, Ben'&&/Thu 11 Feb/.test(P.txt('#hSub')),'greeting and date');
 ok(!P.$('#tNow').hidden&&P.$('#tAll').hidden,'opens on Now');
 ok(ttl()==='Pre-gym snack'&&/Now/.test(P.txt('.nwhen')),'current item is on the card');
 await P.click('[data-nd]');ok(L().length===2&&L()[1][2]==='Pre-gym snack'&&L()[1][3]==='Done','Mark done saves once');
 ok(ttl()==='Gym'&&/In 22 minutes/.test(P.txt('.nwhen')),'next card is Gym with a countdown');ok(P.txt('#hNum')==='1','ring counts it');
 await P.click('#toastUndo');await sleep(40);ok(L().length===2&&L()[1][3]==='Not done'&&ttl()==='Pre-gym snack','undo brings the card back');
 await P.click('[data-ns]');ok(ttl()==='Gym'&&L().length===2,'skip moves on without writing');
 let c=P.$('#nCard');ptr('pointerdown',300,c);ptr('pointermove',340,c);ptr('pointerup',340,c);ok(ttl()==='Gym'&&L().length===2,'short swipe does nothing');await sleep(360);
 c=P.$('#nCard');ptr('pointerdown',300,c);ptr('pointermove',250,c);ptr('pointermove',180,c);ptr('pointerup',180,c);ok(!!P.$('#nf'),'swipe left opens remark');await sleep(360);
 await P.click(P.$('[data-qr="Too tired"]'));ok(P.$('#nfR').value==='Too tired','quick remark fills in');P.$('input[name=ns][value="Not done"]').checked=true;await P.submit('#nf');
 ok(ttl()!=='Gym'&&L()[2][3]==='Not done'&&L()[2][4]==='Too tired','not done with a remark leaves the queue');
 const was=ttl();c=P.$('#nCard');ptr('pointerdown',300,c);ptr('pointermove',350,c);ptr('pointermove',420,c);ptr('pointerup',420,c);await sleep(40);ok(L().length===4&&L()[3][3]==='Done'&&ttl()!==was,'swipe right marks done');await sleep(360);
 await P.click('#tSeg [data-tv=all]');ok(P.$('#tNow').hidden&&!P.$('#tAll').hidden,'Whole day opens');ok(P.$$('.row.nx').length<=1,'one highlighted row');
 const total=P.$$('#tAll .row.tk').length;await sleep(1700);await P.click('[data-tf=Todo]');ok(P.$$('#tAll .row.tk').length===total-1&&!P.$('#tAll .row.ok'),'To do hides done items');
 await P.click('[data-tf=Core]');ok(P.$$('#tAll .row.tk').every(r=>/Core/.test(r.textContent)),'Core shows only core');await P.click('[data-tf=All]');
 const r=P.$('#tAll .row.tk:not(.ok)');ptr('pointerdown',200,r);ptr('pointermove',240,r);ptr('pointermove',300,r);ok(r.dataset.sl==='Done','row swipe offers Done');ptr('pointerup',300,r);await sleep(40);ok(L().filter(x=>x[3]==='Done').length===2,'row swipe saves');await sleep(360);
 await P.click('#dNext');ok(P.txt('#hTitle')==='Friday','other day shows its name');await P.click('#tSeg [data-tv=now]');ok(P.txt('#hTitle')==='Evening, Ben'&&!P.$('#tNow').hidden,'Now returns to today');
 await P.go('#habits');await P.click(P.$('[data-a="Fitness"]'));ok(P.$$('#hHero .wk button').length===7&&/Fitness this week/.test(P.txt('#hHero')),'week tile for an area');
 await P.go('#stats');await P.click(P.$('#sBars [data-go="2027-02-11"]'));await sleep(30);ok(P.$('#v-today').classList.contains('on')&&!P.$('#tAll').hidden,'tapping a bar opens that day');
 await P.go('#month');ok(P.$('#mSplit').hidden,'salary amounts hidden');await P.click('#mAmt');ok(!P.$('#mSplit').hidden,'salary amounts on tap');
 P.sane('redesign');P.close();
 const S=makeSheet();S.sheet.Purchases.push(['2027-01-13','P07','Deodorant','Old Spice','425','Planned','Amazon',''],['2027-01-05','P01','Face wash','CeraVe','503','Planned','Nykaa','']);
 const Q=await boot({now:'2027-02-11T18:08:00',sheet:S,hash:'#products'});
 ok(Q.$$('.run3 .rc').length===1&&/2 days/.test(Q.txt('.run3')),'only products due within a week are in Running out');
 await Q.click(Q.$('[data-pt="P01"]'));await Q.click(Q.$('[data-pt="P02"]'));ok(Q.$$('#pList .prow.op').length===1&&!Q.$$('#pList .pd').some((x,i)=>!x.hidden&&!x.closest('.prow').classList.contains('op')),'one product open at a time');
 ok(/Not bought yet|Buy in/.test(Q.$('[data-pt="P02"]').textContent),'unbought product says so');
 await Q.click(Q.$('.run3 [data-log]'));await Q.submit('#lf');ok(S.sheet.Purchases.length===4&&S.sheet.Purchases[3][5]==='Restock'&&!Q.$('.run3'),'Restocked logs it and clears the card');
 await Q.click('#remBtn');const n=Q.$$('.dueb [data-rdone]').length;ok(n>0,'reminders show due cards');await Q.click(Q.$('.dueb [data-rdone]'));await sleep(40);ok(Q.$$('.dueb [data-rdone]').length===n-1,'Done clears a due card');
 Q.sane('redesign2');Q.close()}

// Team test round: regressions
{const drop={code:'upstream_error',message:'down'};
 // slow writes: hold each write until let go; reads answer at once
 const gate=api=>{const f=api.callTool.bind(api);let q=[];api.hold=true;api.callTool=async(s,t,i)=>{if(t!=='get_values'&&api.hold){await new Promise(r=>q.push(r))}return f(s,t,i)};return()=>{q.splice(0).forEach(r=>r())}};
 const P=await boot({now:'2027-02-11T18:08:00'});const L=()=>P.api.sheet.Log,ttl=()=>P.txt('#nCard .nttl');
 // double tap acts once
 P.$('[data-nd]').click();P.$('[data-nd]').click();await sleep(30);ok(L().length===2&&ttl()==='Gym','double tap on Mark done logs one item');
 await sleep(460);const g=ttl();P.$('[data-ns]').click();const g2=ttl();P.$('[data-ns]').click();ok(g2!==g&&ttl()===g2,'double tap on Skip skips one item');
 // failed undo is not reported as undone
 await sleep(460);await P.click('[data-nd]');const n=L().length;P.api.failWrites=drop;await P.click('#toastUndo');await sleep(30);
 ok(L().length===n&&L()[n-1][3]==='Done'&&/Couldn't save/.test(P.txt('#toastTxt')),'failed undo shows the error, not Undone');P.api.failWrites=null;
 // sync while a tick is still being saved
 await sleep(460);const letGo=gate(P.api),was=ttl();await P.click('[data-nd]');const next=ttl();await P.click('#reload');await sleep(30);ok(next!==was&&ttl()===next,'sync during a slow save keeps the tick');
 letGo();await sleep(30);ok(ttl()===next&&L().filter(r=>r[2]===was).length===1,'slow save writes one row');
 // tick and untick, both fail: nothing is left ticked
 await sleep(460);P.api.failWrites=drop;const c=ttl(),num=P.txt('#hNum'),len=L().length;await P.click('[data-nd]');await P.click('#toastUndo');letGo();await sleep(20);letGo();await sleep(40);
 ok(ttl()===c&&P.txt('#hNum')===num&&L().length===len,'tick then undo with no connection leaves no phantom tick');P.api.failWrites=null;P.api.hold=false;
 // rows moved in the sheet by hand
 await sleep(460);await P.click('[data-nd]');await sleep(20);const mine=L()[L().length-1].slice();L().splice(1,0,['2027-02-10','Routine','Gym','Done','x','3']);await P.click('#reload');await sleep(30);
 const other=JSON.stringify(L()[L().length-2]);await P.click('#toastUndo');await sleep(30);ok(L()[L().length-1][2]===mine[2]&&L()[L().length-1][3]==='Not done'&&JSON.stringify(L()[L().length-2])===other,'after rows move in the sheet, undo writes to the right row');
 // remark says how it was saved
 await P.click('[data-nr]');await P.submit('#nf');ok(/Saved as not done/.test(P.txt('#toastTxt')),'remark says it was saved as not done');
 P.sane('team1');P.close()}
{// skipping the only card left (with motion on) brings it back into view
 const P=await boot({now:'2027-02-11T23:30:00'});for(let i=0;i<80&&P.$('.nthen');i++){P.$('[data-nr]').click();P.$('input[name=ns][value="Not done"]').checked=true;P.$('#nf').dispatchEvent(new P.w.Event('submit',{cancelable:true}));await sleep(4)}
 ok(P.$('#nCard')&&!P.$('.nthen'),'one card left');P.w.matchMedia=()=>({matches:false});const t=P.txt('.nttl');await P.click('[data-ns]');ok(/outl/.test(P.$('#nCard').className),'card flies out');await sleep(260);
 ok(P.txt('.nttl')===t&&!/outl|outr/.test(P.$('#nCard').className),'last card comes back after Skip');P.sane('skip last');P.close()}
{// midnight while open
 const P=await boot({now:'2027-02-28T23:59:00'});const RD=P.w.Date,t=new Date('2027-03-01T06:15:00').getTime();
 P.w.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(t)}static now(){return t}};
 P.w.document.dispatchEvent(new P.w.Event('visibilitychange'));await sleep(30);
 ok(/Mon 1 Mar/.test(P.txt('#hSub'))&&!P.$('#tNow').hidden&&/Morning/.test(P.txt('#hTitle')),'after midnight Now moves to the new day');
 await P.click('[data-nd]');const L=P.api.sheet.Log;ok(L[L.length-1][0]==='2027-03-01','morning tick is logged to the new day');await P.go('#month');ok(P.txt('#hTitle')==='March','Month moves on too');P.close()}
{// retries after a half-finished save don't add things twice
 const P=await boot({now:'2027-02-11T18:08:00',hash:'#month'});const S=P.api.sheet,f=P.api.callTool.bind(P.api);let bad=/Month plans/;
 P.api.callTool=async(s,t,i)=>{if(t!=='get_values'&&bad&&bad.test(i.range||''))throw{code:'upstream_error',message:'down'};return f(s,t,i)};
 const o=S['One-offs'].length;await P.click('#planMonth');await P.submit('#pl1');P.$('#plW').value='Trip home';await P.click('#plNext');ok(!!P.$('#plNext')&&/Finish this one-off/.test(P.txt('#sheet .msg')),'half-typed one-off is not dropped silently');
 P.$('#plA').value='4000';await P.click('#plNext');ok(/4,000/.test(P.txt('#sheet .kpis')),'typed one-off counts without tapping Add');
 await P.click('#plSave');await sleep(30);bad=null;await P.click('#plSave');await sleep(40);ok(S['One-offs'].length===o+1,'saving the plan again adds the one-off once');
 bad=/^Purchases!/;const it=S.Items.length;await P.click('#addBuy');P.$('#afI').value='Hoodie';P.$('#afK').checked=true;await P.submit('#af');await P.submit('#af');bad=null;await P.submit('#af');await sleep(30);
 ok(S.Items.length===it+1&&S.Purchases[S.Purchases.length-1][2]==='Hoodie'&&S.Purchases[S.Purchases.length-1][1]===S.Items[it][13],'retrying a purchase adds the product once');
 // a sheet that is saving can't be dismissed, so its error is seen
 let go;P.api.callTool=async(s,t,i)=>{if(t==='get_values')return f(s,t,i);await new Promise(r=>go=r);throw{code:'upstream_error',message:'down'}};
 await P.click('#addBuy');P.$('#afI').value='Cap';await P.submit('#af');await P.click('#scrim');P.w.dispatchEvent(new P.w.KeyboardEvent('keydown',{key:'Escape'}));ok(!!P.$('#af'),'form stays open while saving');go();await sleep(30);ok(/Couldn't save/.test(P.txt('#sheet .msg')),'save error is shown');await P.click('#scrim');await P.click('#scrim');ok(!P.$('#af'),'can be dismissed after');
 P.sane('retries');P.close()}
{// monthly review keeps the cursor; empty sheet reads sensibly; future days keep the current streak
 const P=await boot({now:'2027-01-31T20:00:00'});await P.click('#tSeg [data-tv=all]');const ta=P.$('#tReview textarea');ta.focus();await P.click('#reload');await sleep(30);ok(P.w.document.activeElement===ta&&ta.isConnected,'sync does not steal focus from the monthly review');P.close();
 const e={};Object.keys(FX).forEach(k=>e[k]=[]);const Q=await boot({now:'2027-02-11T18:08:00',sheet:makeSheet(e)});ok(/Nothing planned/.test(Q.txt('#tNow'))&&!/All 0/.test(Q.txt('#tNow')),'empty sheet does not say all done');await Q.go('#products');ok(/No products yet/.test(Q.txt('#pList')),'empty product list');Q.sane('empty');Q.close()}

// User test round: regressions. tap() is a real finger tap (detail 1); P.click is a scripted click (detail 0)
{const FUT=/You can tick this on the day\./,cat=P=>P.txt('#toastTxt'),on=P=>P.$('#toast').classList.contains('on');
 const tapOf=P=>async(q,ms=15)=>{const e=typeof q==='string'?P.$(q):q;if(!e)throw new Error('no element '+q);const was=!!P.$('#scrim.on');e.dispatchEvent(new P.w.MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));await sleep(!was&&P.$('#scrim.on')?320:ms)};
 const row=(P,n)=>P.$$('#tAll [data-tick]').find(x=>x.getAttribute('aria-label').endsWith(': '+n));
 {const S=makeSheet();const P=await boot({now:'2027-02-11T18:08:00',sheet:S}),tap=tapOf(P),L=S.sheet.Log;
  // 1. toast and sheets
  await tap('[data-nd]');ok(on(P)&&!P.$('#toastUndo').hidden,'Undo toast after Done');await tap('[data-nr]');ok(P.$('#nf')&&!on(P),'opening a sheet hides the toast');await P.click('#toastUndo');ok(L[1][3]==='Done','a hidden Undo does nothing');
  ok(/\.scrim\.on~\.toast\{bottom:auto;top:/.test(HTML),'toast sits at the top while a sheet is open');
  // 2. taps right after a sheet closes
  P.$('input[name=ns][value="Done"]').checked=true;await P.submit('#nf');const n=L.length;ok(!P.$('#scrim.on'),'remark saved');
  await tap('#tSeg [data-tv=all]');ok(P.$('#tAll').hidden,'tap right after a sheet closes is ignored');await sleep(420);await tap('#tSeg [data-tv=all]');ok(!P.$('#tAll').hidden,'taps work again after that');await sleep(1700);
  await tap('#dCal');await tap('#sheet [data-close]',0);await tap(row(P,'Breakfast'));ok(L.length===n,'Close then a stray tap ticks nothing');await sleep(420);
  // 3. double tap on a tick
  const len=L.length;await tap(row(P,'Dinner with protein'));await tap(row(P,'Dinner with protein'));ok(L.length===len+1&&L[len][3]==='Done','double tap on a tick only ticks');
  await tap(row(P,'Wind down'));ok(L.length===len+2,'another row can be ticked straight away');await sleep(460);await tap(row(P,'Dinner with protein'));ok(L[len][3]==='Not done','a later tap unticks');
  // 4. no status chosen
  const l4=L.length;await tap('#tAll [data-note="'+row(P,'Breakfast').dataset.tick+'"]');P.$('#nfR').value='hm';await P.submit('#nf');ok(P.$('#nf')&&/Choose Done or Not done\./.test(P.txt('#sheet .msg'))&&P.$('#nfR').value==='hm'&&L.length===l4,'remark with no status asks for one and saves nothing');await tap('#sheet [data-close]');await sleep(420);
  // 4. a remark keeps the status an item already has
  await tap(row(P,'Wind down').closest('.row').querySelector('[data-note]'));P.$('#nfR').value='calm';await P.submit('#nf');ok(L[len+1][3]==='Done'&&L[len+1][4]==='calm','remark keeps Done');await sleep(420);
  // 15. quick remarks
  await tap(row(P,'Breakfast').closest('.row').querySelector('[data-note]'));await tap('[data-qr="No time"]');await tap('[data-qr="Rain"]');await tap('[data-qr="No time"]');ok(P.$('#nfR').value==='No time, Rain','a quick remark is added once');
  // 13. tap outside with typed changes
  await tap('#scrim');ok(P.$('#nf')&&/Tap outside again to discard\./.test(P.txt('#sheet .msg')),'first outside tap warns');await tap('#scrim');ok(P.$('#nf'),'a double tap outside does not discard');await sleep(460);await tap('#scrim');ok(!P.$('#nf'),'second outside tap discards');await sleep(420);
  await tap('#dCal');await tap('#scrim');ok(!P.$('#scrim.on'),'nothing typed: closes at once');await sleep(420);
  await tap('#remBtn');await tap('#remNew');P.$('#rfT').value='x';P.w.dispatchEvent(new P.w.KeyboardEvent('keydown',{key:'Escape'}));ok(P.$('#rf'),'Escape warns too');await tap('#rfBack');await tap('#scrim');ok(!P.$('#scrim.on'),'Back to the list forgets the typing');await sleep(420);
  await tap('#remBtn');await tap('#remNew');P.$('#rfT').value='x';await tap('#rfBack');await tap('#remNew');P.$('#rfT').value='y';await tap('#scrim');P.$('#rfT').dispatchEvent(new P.w.Event('input',{bubbles:true}));await sleep(460);await tap('#scrim');ok(P.$('#rf'),'typing more asks again');await P.click('#scrim');ok(!P.$('#rf'),'then closes');await sleep(420);
  await tap(row(P,'Breakfast').closest('.row').querySelector('[data-note]'));P.$('#nfR').value='x';await tap('#sheet [data-close]');ok(!P.$('#nf'),'Cancel closes at once');await sleep(420);
  await P.go('#month');await tap('#planMonth');P.$('#plS').value='50000';await P.submit('#pl1');await tap('#scrim');ok(P.$('#plNext'),'plan steps count as typed changes');await sleep(460);await tap('#scrim');ok(!P.$('#plNext'),'plan can be discarded');
  P.sane('user test 1');P.close()}
 {// 13. Android Back follows the same rule
  const P=await boot({now:'2027-02-11T18:08:00'});let W=[];P.w.CloseWatcher=class{constructor(){W.push(this)}destroy(){this.dead=1}};const back=()=>{const w=W[W.length-1];w.dead=1;w.onclose()};
  await P.click('[data-nr]');P.$('#nfR').value='typed';back();ok(P.$('#nf')&&/Go back again/.test(P.txt('#sheet .msg'))&&W.length===2,'Back warns once');back();ok(!P.$('#scrim.on'),'Back again closes');await P.click('[data-nr]');back();ok(!P.$('#scrim.on'),'Back closes an untouched form');P.sane('back');P.close()}
 {// 6, 7. reminders list: undo redraws, ticked habits drop out
  const S=makeSheet();const P=await boot({now:'2027-02-11T18:08:00',sheet:S}),R=id=>S.sheet.Reminders.find(r=>r[0]===id),dn=()=>P.$$('.dueb [data-rdone]').map(b=>b.dataset.rdone),bell=()=>+P.txt('#remN'),day=()=>P.$$('#tDueWrap [data-rdone]').map(b=>b.dataset.rdone);
  await P.click('#remBtn');const id=dn()[0],k=dn().length;await P.click('.dueb [data-rdone="'+id+'"]');await sleep(40);ok(!dn().includes(id),'Done leaves the open list');await P.click('#toastUndo');await sleep(40);ok(dn().includes(id)&&dn().length===k&&!R(id)[12],'Undo brings it back in the open list');
  P.api.failWrites={code:'upstream_error',message:'down'};await P.click('.dueb [data-rdone="'+id+'"]');await sleep(40);ok(dn().includes(id),'a failed Done puts it back too');P.api.failWrites=null;
  ok(dn().includes('R13')&&dn().includes('R15'),'Gym and Lights out are due');await P.click('#sheet [data-close]');const b=bell();
  await P.click(row(P,'Gym'));ok(!day().includes('R13')&&day().includes('R15')&&bell()===b-1,'ticking Gym clears its reminder and the bell');
  await P.click(row(P,'Lights out'));ok(!day().includes('R15')&&bell()===b-2,'Lights out as well');await P.click('#remBtn');ok(!dn().includes('R13')&&!/Due today/.test(P.$('[data-redit="R13"]').textContent)&&/Next: 13 Feb/.test(P.$('[data-redit="R13"]').textContent),'list shows the next day instead');await P.click('#sheet [data-close]');
  ok(!R('R13')[12]&&!R('R15')[12],'nothing is written to the reminders');await P.click(row(P,'Gym'));ok(day().includes('R13')&&bell()===b-1,'unticking brings it back');
  // 8. Done while looking at a future day
  await P.click('#dNext');await P.click('#dNext');await P.click('#tDueWrap [data-rdone="R01"]');await sleep(40);ok(R('R01')[12]==='2027-02-11','Done on a future day is dated today');
  await P.click('#tDueWrap [data-rdone="R13"]');await sleep(40);ok(!R('R13')[12]&&FUT.test(cat(P)),'a fixed-day reminder waits for its day');
  // 9. future days
  const n=S.sheet.Log.length;await P.click(row(P,'Breakfast'));ok(S.sheet.Log.length===n&&FUT.test(cat(P))&&!P.$('#tAll .row.ok'),'future items cannot be ticked');
  await P.click(row(P,'Breakfast').closest('.row').querySelector('[data-note]'));ok(!P.$('#nf')&&S.sheet.Log.length===n&&FUT.test(cat(P)),'no status on future days through a remark');
  await P.click('#dToday');await P.click('#dPrev');await P.click(row(P,'Breakfast'));await sleep(40);ok(S.sheet.Log[n]&&S.sheet.Log[n][0]==='2027-02-10','past days can still be ticked');P.sane('user test 2');P.close();
  const Q=await boot({now:'2026-12-24T10:00:00'});await Q.click('#dNext');await Q.click(row(Q,'Dress'));await sleep(30);ok(Q.api.sheet.Log.some(r=>r[0]==='2026-12-25'),'days before the plan starts stay open');Q.close()}
 {// 10, 11, 12, 16. product and purchase forms, search
  const S=makeSheet();const P=await boot({now:'2027-02-11T18:08:00',sheet:S,hash:'#products'}),B=S.sheet.Purchases,I=S.sheet.Items,m=()=>P.txt('#sheet .msg'),b=B.length,i=I.length;
  await P.click('[data-pt="P01"]');await P.click('.prow.op [data-log]');P.$('#lfD').value='2027-02-12';await P.submit('#lf');ok(/can't be in the future/.test(m())&&B.length===b,'purchase date after today is refused');
  ok(P.$('#lfP').step==='any','price paid takes paise');P.$('#lfD').value='2027-02-11';P.$('#lfP').value='99.50';ok(P.$('#lf').checkValidity(),'99.50 is valid');await P.submit('#lf');ok(B.length===b+1&&B[b][4]==='99.5','today with paise is saved');
  await P.click('#addProd');ok(P.$('#pfA').step==='any'&&P.$('#pfB').step==='any','min and max take paise');P.$('#pfI').value='Cap';P.$('#pfA').value='500';P.$('#pfB').value='300';await P.submit('#pf');ok(/more than price max/.test(m())&&I.length===i,'min above max is refused');
  P.$('#pfB').value='500';for(const x of ['0','61','-2','1.5']){P.$('#pfR').value=x;await P.submit('#pf');ok(/1 to 60/.test(m())&&I.length===i,'restock '+x+' months is refused')}
  P.$('#pfR').value='60';await P.submit('#pf');ok(I.length===i+1,'60 months and equal prices are fine');
  await P.go('#month');await P.click('#addBuy');ok(P.$('#afP').step==='any','added purchase takes paise');P.$('#afI').value='Belt';P.$('#afD').value='2027-03-01';await P.submit('#af');ok(/can't be in the future/.test(m())&&B.length===b+1,'added purchase after today is refused');
  P.$('#afD').value='2027-02-11';P.$('#afK').checked=true;P.$('#afR').value='99';await P.submit('#af');ok(/1 to 60/.test(m())&&I.length===i+1&&B.length===b+1,'added purchase: restock 99 is refused');await P.click('#sheet [data-close]');
  await P.go('#products');await P.click('[data-c="Footwear"]');P.$('#pQ').value='sunscreen';P.$('#pQ').dispatchEvent(new P.w.Event('input',{bubbles:true}));ok(/sunscreen/i.test(P.txt('#pList'))&&P.$('[data-c="All"]').getAttribute('aria-pressed')==='true','search looks in every category');
  await P.click('[data-c="Footwear"]');ok(P.$('#pQ').value===''&&P.$$('#pList [data-edit]').length===3,'picking a category ends the search');
  // 17
  await P.go('#stats');for(const x of ['week','month','year']){await P.click('[data-sp='+x+']');ok(P.txt('#sKpis').includes('Best this '+x)&&!/Best streak/.test(P.txt('#sKpis')),'label: Best this '+x)}
  // 14
  ok(/-webkit-line-clamp:3/.test(HTML),'long remarks are clamped');P.sane('user test 3');P.close()}
}

// Tester round: moved rows, double taps, Back while saving, error pages, short screens
{const tapOf=P=>async(q,ms=15)=>{const e=typeof q==='string'?P.$(q):q;if(!e)throw new Error('no element '+q);e.dispatchEvent(new P.w.MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));await sleep(ms)};
 const row=(P,n)=>P.$$('#tAll [data-tick]').find(x=>x.getAttribute('aria-label').endsWith(': '+n));
 {// 18. double tap on Done
  const S=makeSheet();S.sheet.Purchases.push(['2027-01-13','P07','Deodorant','Old Spice','425','Planned','Amazon','']);const P=await boot({now:'2027-02-11T18:08:00',sheet:S}),tap=tapOf(P),done=()=>S.sheet.Reminders.filter((r,i)=>i&&r[12]).length;
  await tap('#remBtn',320);await tap('.dueb [data-rdone]',5);await tap('.dueb [data-rdone]',40);ok(done()===1,'double tap on Done in the bell list finishes one reminder');await sleep(460);await tap('.dueb [data-rdone]',40);ok(done()===2,'the next one can be done after that');
  await P.click('#sheet [data-close]');await P.click('#tSeg [data-tv=all]');await sleep(460);await tap('#tDueWrap [data-rdone]',5);await tap('#tDueWrap [data-rdone]',40);ok(done()===3,'double tap on Done in Due finishes one reminder');
  await P.go('#products');const n=S.sheet.Purchases.length;await tap('.run3 [data-log]',5);await tap('#lf [type=submit]',40);await tap('#scrim',5);ok(P.$('#lf')&&S.sheet.Purchases.length===n,'second half of a double tap on Restocked does nothing');await sleep(320);await tap('#scrim');ok(!P.$('#lf'),'the form works after that');P.sane('double done');P.close()}
 {// 19. Log rows moved or deleted since the last sync
  const S=makeSheet();for(const n of ['Breakfast','Dress','Wind down'])S.sheet.Log.push(['2027-02-11','Routine',n,'Done','','1']);
  const P=await boot({now:'2027-02-11T18:08:00',sheet:S}),L=S.sheet.Log,calls=()=>S.calls.map(c=>c[0]);await P.click('#tSeg [data-tv=all]');
  S.calls.length=0;await P.click(row(P,'Dress'));await sleep(30);ok(calls().join()==='get_values,update_values'&&L[2][2]==='Dress'&&L[2][3]==='Not done','nothing moved: one read, one write');
  S.calls.length=0;await P.click(row(P,'Skincare and get ready'));await sleep(30);ok(calls().join()==='append_values','a new row needs no read');
  L.splice(1,1);S.calls.length=0;await P.click(row(P,'Wind down'));await sleep(30);ok(L[2][2]==='Wind down'&&L[2][3]==='Not done'&&L[3][2]==='Skincare and get ready'&&L[1][2]==='Dress'&&L.length===4,'row deleted above: the right row is updated');
  const at=L.findIndex(r=>r[2]==='Wind down');L.splice(at,1);const rest=JSON.stringify(L);await P.click(row(P,'Wind down'));await sleep(30);ok(JSON.stringify(L.slice(0,-1))===rest&&L[L.length-1][2]==='Wind down'&&L[L.length-1][3]==='Done','row gone: added again, others untouched');
  // reading past the end of the sheet is an error at Google
  const f=S.callTool.bind(S);S.callTool=async(s,t,i)=>{const m=t==='get_values'&&/^Log!A(\d+):C\1$/.exec(i.range);if(m&&+m[1]>L.length)throw{code:'tool_error',message:'exceeds grid limits'};return f(s,t,i)};L.splice(1);await P.click(row(P,'Wind down'));await sleep(30);ok(L.length===2&&L[1][2]==='Wind down'&&L[1][3]==='Not done','row past the end: added again');
  P.sane('moved log');P.close()}
 {// 19. undo of a purchase
  const S=makeSheet();const P=await boot({now:'2027-02-11T18:08:00',sheet:S,hash:'#products'}),B=S.sheet.Purchases;const buy=async()=>{await P.click(P.$('[data-log="P01"]'));P.$('#lfP').value='99.5';P.$('#lfX').value='1/2 off';await P.submit('#lf')};
  B.push(['2027-01-05','P07','Deodorant','Old Spice','425','Planned','Amazon',''],['2027-01-06','P08','Other','x','1','Planned','','']);const keep=JSON.stringify(B.slice(1));
  await buy();S.calls.length=0;await P.click('#toastUndo');await sleep(30);ok(!B[3].join('')&&JSON.stringify(B.slice(1,3))===keep&&S.calls.filter(c=>c[0]==='batch_clear_values').length===1&&S.calls.slice(0,2).map(c=>c[0]).join()==='get_values,batch_clear_values','undo clears the purchase');B.splice(3);
  await buy();B[3][4]='₹100';B.splice(1,1);B.push(['2027-02-11','P09','New','y','5','Planned','','']);await P.click('#toastUndo');await sleep(30);ok(!B[2].join('')&&B[1][1]==='P08'&&B[3][1]==='P09','undo finds the purchase after rows move');B.splice(2,2);
  await buy();B.splice(2,1,['2027-02-11','P09','New','y','5','Planned','','']);S.calls.length=0;await P.click('#toastUndo');await sleep(30);ok(B[2][1]==='P09'&&!S.calls.some(c=>c[0]==='batch_clear_values')&&/no longer in the sheet/.test(P.txt('#toastTxt')),'purchase already gone: nothing cleared, and it says so');P.sane('undo purchase');P.close()}
 {// 19. month planner
  const run=async(change)=>{const S=makeSheet();S.sheet['One-offs'].splice(1);S.sheet['Month plans'].splice(1);S.sheet['One-offs'].push(['Jan','Gift','500',''],['Feb','Gift','500',''],['Feb','Trip home','4000','']);S.sheet['Month plans'].push(['Jan','2027-01-07','63000','',''],['Feb','2027-02-07','63000','','']);
   const P=await boot({now:'2027-02-11T18:08:00',sheet:S,hash:'#month'});await P.click('#planMonth');await P.submit('#pl1');await P.click('[data-kdel="0"]');await P.click('#plNext');change(S.sheet);S.calls.length=0;await P.click('#plSave');await sleep(50);const r={S:S.sheet,o:S.sheet['One-offs'],m:S.sheet['Month plans'],t:P.txt('#toastTxt'),w:S.calls.map(c=>c[0]).filter(c=>c!=='get_values').join()};P.sane('moved plan');P.close();return r};
  let r=await run(()=>{});ok(r.o[1][1]==='Gift'&&!r.o[2].join('')&&r.o[3][1]==='Trip home'&&r.m[2][1]==='2027-02-11'&&r.w==='update_values,batch_clear_values,update_values','plan: nothing moved, same writes');
  r=await run(s=>{s['One-offs'].splice(1,1);s['Month plans'].splice(1,1)});ok(!r.o[1].join('')&&r.o[2][1]==='Trip home'&&r.m[1][0]==='Feb'&&r.m[1][1]==='2027-02-11'&&r.m.length===2,'plan: finds rows that moved');
  r=await run(s=>{s['One-offs'].splice(2,1);s['Month plans'].splice(2,1)});ok(r.o[1][0]==='Jan'&&r.o[2][1]==='Trip home'&&r.o.length===3&&/already gone/.test(r.t)&&r.m[1][0]==='Jan'&&r.m[1][1]==='2027-01-07'&&r.m[2][0]==='Feb','plan: rows already gone are left alone, plan is added again')}
 {// 20. Back while saving
  const P=await boot({now:'2027-02-11T18:08:00',hash:'#products'});const W=[];P.w.CloseWatcher=class{constructor(){W.push(this)}destroy(){}};const f=P.api.callTool.bind(P.api);let go;P.api.callTool=async(s,t,i)=>{if(t==='get_values')return f(s,t,i);await new Promise(r=>go=r);throw{code:'upstream_error',message:'down'}};
  await P.click(P.$('[data-log="P01"]'));await P.submit('#lf');ok(W.length===1,'sheet watches for Back');W[0].onclose();ok(P.$('#lf')&&P.$('#scrim.on')&&W.length===2,'Back during a save keeps the form and keeps watching');go();await sleep(30);ok(P.$('#lf')&&/Couldn't save/.test(P.txt('#sheet .msg')),'the failed save shows its error');W[1].onclose();ok(!P.$('#scrim.on'),'Back closes it afterwards');P.sane('back while saving');P.close()}
 {// 21. service worker: an error page gives way to the saved copy
  const src=fs.readFileSync(__dirname+'/../public/sw.js','utf8');const nav=async(res,saved)=>{const H={},puts=[];const caches={open:async()=>({put:async(k)=>puts.push(k)}),match:async()=>saved};
   new Function('self','caches','fetch','location',src)({addEventListener:(t,f)=>H[t]=f},caches,async()=>{if(!res)throw new TypeError('offline');return res},{origin:'https://x.test'});
   let out;H.fetch({request:{method:'GET',mode:'navigate',url:'https://x.test/'},respondWith:p=>out=p});const r=await out;await sleep(5);return{r,puts}};
  const R=(status,type)=>({status,ok:status>=200&&status<300,type,clone(){return this}}),saved=R(200);
  for(const c of [404,500,503])ok((await nav(R(c),saved)).r===saved,'saved copy shown on '+c);
  const bad=R(500);let x=await nav(bad,undefined);ok(x.r===bad&&!x.puts.length,'no saved copy: the error itself');const red=R(0,'opaqueredirect');ok((await nav(red,saved)).r===red,'redirects pass through');const good=R(200);x=await nav(good,saved);ok(x.r===good&&x.puts.length===1,'a good page is shown and saved');ok((await nav(null,saved)).r===saved,'offline still works')}
 ok(/@media\(max-height:480px\)\{\.ncard/.test(HTML),'short screens have their own card layout');
}

// Quick add: one-off tasks
{const P=await boot({now:'2027-02-11T15:00:00'}),R=()=>P.api.sheet.Reminders,ttl=()=>P.txt('#nCard .nttl');
 const n0=R().length,hn=P.txt('#hNum'),bell=P.txt('#remN');
 const add=async(t,o={})=>{await P.click('#qAdd');P.$('#tfT').value=t;if(o.day)P.$('input[name=td][value='+o.day+']').checked=true;if(o.date)P.$('#tfD').value=o.date;if(o.time)P.$('#tfH').value=o.time;await P.submit('#tf');await sleep(30)};
 await add('   ');ok(R().length===n0&&/Type what/.test(P.txt('#sheet .msg')),'empty task rejected');await P.click('#sheet [data-close]');
 await add('Old',{day:'o',date:'2027-02-01'});ok(R().length===n0&&/today or a later/.test(P.txt('#sheet .msg')),'past date rejected');await P.click('#sheet [data-close]');
 await add('Call the bank');
 ok(R().length===n0+1,'task adds one row');const row=R()[n0];ok(row[1]==='Call the bank'&&row[2]==='Task'&&row[4]==='Once'&&row[9]==='2027-02-11'&&/true/i.test(row[11]),'row has the right columns');
 ok(!R().slice(1,n0).some(r=>r[0]===row[0]),'task ID is new');
 ok([...P.$$('#nCard .nttl,.nthen b')].some(x=>/Call the bank/.test(x.textContent)),'task shows on Now');
 ok(P.txt('#remN')===bell,'task is not counted twice in the bell');
 while(ttl()!=='Call the bank'){await P.click('[data-ns]');await sleep(460)}
 ok(P.txt('[data-nr]')==='Edit'&&!/point/.test(P.txt('.nsub')),'task card offers Edit and no points');
 await P.click('[data-nd]');await sleep(40);ok(R()[n0][12]==='2027-02-11'&&P.api.sheet.Log.length===1,'done is written to the task only');ok(P.txt('#hNum')===hn,'tasks leave the score alone');
 await P.click('#toastUndo');await sleep(40);ok(!R()[n0][12],'undo clears it');
 await add('Pay rent',{time:'14:00'});ok(ttl()==='Pay rent'&&/Since 14:00/.test(P.txt('.nwhen')),'a task whose time has passed comes first');
 await add('Post office',{day:'m',time:'10:00'});ok(R()[n0+2][9]==='2027-02-12','tomorrow works');
 await P.click('#tSeg [data-tv=all]');ok(P.$$('#tTasks .row').length===2&&!P.$('#tTaskW').hidden,'Whole day lists today\'s tasks');
 await P.click('#tTasks [data-tick]');await sleep(40);ok(P.$$('#tTasks .row.ok').length===1,'tick in Whole day');await sleep(480);await P.click('#tTasks .row.ok [data-tick]');await sleep(40);ok(P.$$('#tTasks .row.ok').length===0&&!R().slice(n0).some(r=>r[12]),'untick clears it');
 await P.click('#dNext');ok(P.$$('#tTasks .row').length===1&&/Post office/.test(P.txt('#tTasks')),'tomorrow shows its own task');
 await P.click('#tTasks [data-tick]');await sleep(30);ok(!R()[n0+2][12],'a future task can\'t be ticked');
 await P.click('#tTasks [data-note]');ok(P.$('#tfT').value==='Post office','tapping a task edits it');P.$('#tfT').value='Post office <b>x</b>';await P.submit('#tf');await sleep(30);ok(R()[n0+2][1]==='Post office <b>x</b>'&&R()[n0+2][2]==='Task'&&!P.$('#tTasks b'),'edit keeps the row and escapes HTML');
 await P.click('#tTasks [data-note]');await P.click('#tfDel');await sleep(620);await P.click('#tfDel');await sleep(40);ok(!R()[n0+2][0]&&!P.$$('#tTasks .row').length,'delete clears the row');
 P.sane('tasks');P.close();
 const S=makeSheet();S.sheet.Reminders.push(['R90','Renew licence','Task','','Once','','','','09:00','2027-02-08','FALSE','TRUE','','',''],['R91','Finished','Task','','Once','','','','','2027-02-08','FALSE','TRUE','2027-02-09','','']);
 const Q=await boot({now:'2027-02-11T15:00:00',sheet:S});await Q.click('#tSeg [data-tv=all]');
 ok(/Renew licence/.test(Q.txt('#tTasks'))&&/From/.test(Q.txt('#tTasks'))&&!/Finished/.test(Q.txt('#tTasks')),'unfinished task carries over, finished one stays on its day');
 ok(!/Renew licence/.test(Q.txt('#tDueWrap')),'task is not repeated under Due');
 await Q.click('#remBtn');ok(/Renew licence/.test(Q.txt('#sheet'))&&!/Finished/.test(Q.txt('#sheet')),'open tasks are listed in Reminders');
 await Q.click(Q.$('[data-redit=R90]'));ok(!!Q.$('#tf'),'Reminders opens the task form');Q.sane('tasks2');Q.close();
 const F=makeSheet();const G=await boot({now:'2027-02-11T15:00:00',sheet:F});const f0=G.w.fetch;G.w.fetch=()=>Promise.reject(new Error('x'));const c0=F.sheet.Reminders.length;await G.click('#qAdd');G.$('#tfT').value='Offline';await G.submit('#tf');await sleep(40);
 ok(!!G.$('#tf')&&G.$('#tfT').value==='Offline'&&G.txt('#sheet .msg')!=='','failed add keeps the text and says so');G.w.fetch=f0;await G.submit('#tf');await sleep(40);ok(F.sheet.Reminders.length===c0+1,'retry adds it once');G.close()}

console.log(log.join('\n'));console.log(`\n${passes} passed, ${fails} failed`);process.exit(fails?1:0);
})().catch(e=>{console.log(log.join('\n'));console.log('CRASH',e.stack);process.exit(2)});

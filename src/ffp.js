/* ---------- Tomujin FFP: the Functional Fitness Program as a private, members-only section ----------
   Who gets in: the owner and teachers (config/roles), plus the @tomujin.edu.mn students the owner adds
   to ffpMembers/{email}. Everyone else does not see the menu item, and the server refuses them anyway.
   The season content (26 weeks, 36 model lessons, exercise cards) lives in ffpProgram/season, which only
   members can read, so it is not part of the public page. The owner loads it once from ffp-program.json.
   A member's own session record: users/{uid}/ffplog/{n} (tier per station, RPE 1-10, a short note).
   Only the student and the teachers read it. No body weight, BMI, rankings or leaderboards anywhere. */
var FFP={member:null,prog:null,progLoaded:false,logs:{},all:[],members:[],sel:0,week:0,msg:null,busy:false,subs:[]};
var FFPTIER={F:'Суурь',D:'Хөгжүүлэх',P:'Гүйцэтгэл'};
var FFPST={A1:'Суулт / алхам',A2:'Түлхэх',B1:'Нугалах (багш)',B2:'Татах',C1:'Зөөх',C2:'Гол булчин'};
var FFPPH={1:'Суурь ба эхлэл',2:'Хүч бүтээх',3:'Хүч ба хурд',4:'Оргил ба эцсийн шалгалт'};
function ffpStaff(){return MYROLE==='admin'||MYROLE==='teacher'}
function ffpOn(){return !!(ME&&(ffpStaff()||FFP.member))}
function ffpStart(){
  if(!db||!ME)return;
  var em=String(ME.email||'').toLowerCase(),U=FFP.subs;
  if(ffpStaff())FFP.member=true;
  else U.push(db.doc('ffpMembers/'+em).onSnapshot(function(d){FFP.member=!!d.exists;if(FFP.member)ffpSubProgram();ffpMenu();ffpRender()},function(){FFP.member=false;ffpMenu();ffpRender()}));
  if(ffpStaff())ffpSubProgram();
  if(MYROLE==='student')U.push(db.collection('users/'+ME.uid+'/ffplog').onSnapshot(function(s){var m={};s.docs.forEach(function(d){m[d.id]=d.data()});FFP.logs=m;ffpRender()},function(){}));
  if(ffpStaff())U.push(db.group('ffplog',{},function(s){FFP.all=s.docs.map(function(d){var x=d.data();x.uid=String(d.ref||'').split('/')[1];return x});ffpRender()},function(){}));
  if(MYROLE==='admin')U.push(db.collection('ffpMembers').onSnapshot(function(s){FFP.members=s.docs.map(function(d){return d.id}).sort();ffpRender()},function(){}));
  ffpMenu();
}
function ffpSubProgram(){
  if(FFP.progSub)return;FFP.progSub=true;
  FFP.subs.push(db.doc('ffpProgram/season').onSnapshot(function(d){FFP.prog=d.exists?d.data():null;FFP.progLoaded=true;ffpRender()},function(){FFP.progLoaded=true;ffpRender()}));
}
function ffpStop(){FFP.subs.forEach(function(u){try{u()}catch(e){}});FFP.subs=[];FFP.progSub=false;FFP.member=null;FFP.prog=null;FFP.progLoaded=false;FFP.logs={};FFP.all=[];FFP.members=[];FFP.msg=null;ffpMenu()}
function ffpMenu(){[].forEach.call(document.querySelectorAll('nav [data-go=ffp]'),function(a){a.hidden=!ffpOn()})}

/* which lesson is today or next (Ulaanbaatar calendar day) */
function ffpNext(P){var t=ymd(new Date()),best=null;
  P.sessions.forEach(function(s){[['PM',s.pmDate],['AM',s.amDate]].forEach(function(g){if(g[1]>=t&&(!best||g[1]<best.d))best={n:s.n,d:g[1],g:g[0]}})});return best}
function ffpDate(iso){var d=new Date(iso+'T00:00:00Z');return ['Ням','Даваа','Мягмар','Лхагва','Пүрэв','Баасан','Бямба'][d.getUTCDay()]+', '+(d.getUTCMonth()+1)+'/'+d.getUTCDate()}
function ffpSess(n){return FFP.prog&&FFP.prog.sessions.filter(function(s){return s.n===n})[0]}

/* owner: load the season from ffp-program.json (the file Claude built from the coach's program) */
function ffpUpload(file,st){
  var r=new FileReader();
  r.onload=function(){var j;try{j=JSON.parse(r.result)}catch(e){st.className='status err';st.textContent='JSON файл уншигдсангүй.';return}
    if(!j||!Array.isArray(j.sessions)||!Array.isArray(j.weeks)){st.className='status err';st.textContent='Энэ файл FFP хөтөлбөр биш байна.';return}
    st.className='status';st.textContent='Хадгалж байна…';
    db.batch([{op:'set',path:'ffpProgram/season',data:j}]).then(function(){st.textContent='✓ Хөтөлбөр ачаалагдлаа: '+j.sessions.length+' хичээл, '+j.weeks.length+' долоо хоног.'},function(e){st.className='status err';st.textContent='Хадгалж чадсангүй: '+String(e&&(e.code||e.message)||e)})};
  r.readAsText(file);
}
function ffpMembersBox(){
  var st=h('p',{cls:'status',role:'status'}),inp=h('input',{type:'email',id:'ffp-add',placeholder:'нэр@'+((window.TPE&&TPE.domain)||'tomujin.edu.mn'),'aria-label':'FFP гишүүний имэйл'});
  function add(){var raw=inp.value.toLowerCase().split(/[\s,;]+/).filter(Boolean),bad=raw.filter(function(e){return !/^[^@\s]+@tomujin\.edu\.mn$/.test(e)});
    if(!raw.length)return;if(bad.length){st.className='status err';st.textContent='Зөвхөн @tomujin.edu.mn хаяг: '+bad.join(', ');return}
    db.batch(raw.map(function(e){return {op:'set',path:'ffpMembers/'+e,data:{at:{__sv:'time'}}}})).then(function(){inp.value='';st.className='status';st.textContent='✓ '+raw.length+' хүн нэмэгдлээ.'},function(e){st.className='status err';st.textContent='Нэмж чадсангүй.'})}
  return h('div',{cls:'box'},[h('h3',{style:'margin:0',text:'FFP гишүүд ('+FFP.members.length+')'}),
    h('p',{cls:'muted',style:'margin:0',text:'Зөвхөн энд нэмсэн сурагчид Tomujin FFP хэсгийг харж, бүртгэлээ хадгална. Багш нар автоматаар орно. Олон имэйлийг таслал эсвэл мөрөөр тусгаарлаж болно.'}),
    h('div',{cls:'editrow'},[inp,h('button',{type:'button',cls:'btn gold small',text:'Нэмэх',onclick:add}),st]),
    h('div',{cls:'chips'},FFP.members.map(function(e){return h('span',{cls:'chip'},[e+' ',h('button',{type:'button',cls:'btn line small','aria-label':e+' хасах',text:'✕',onclick:function(){if(confirm(e+' хаягийг FFP-ээс хасах уу? Түүний хадгалсан бүртгэл устахгүй.'))db.doc('ffpMembers/'+e).delete()}})])}))]);
}

/* ---------- page ---------- */
function ffpRender(){
  var W=$('ffpOut');if(!W||$('v-ffp').hidden)return;
  W.innerHTML='';
  if(!ME){W.appendChild(h('p',{cls:'muted',text:'Нэвтэрнэ үү.'}));return}
  if(FFP.member===null){W.appendChild(h('p',{cls:'muted',text:'Ачаалж байна…'}));return}
  if(!ffpOn()){W.appendChild(h('div',{cls:'box'},[h('p',{style:'margin:0',text:'Tomujin FFP бол хаалттай хөтөлбөр. Таны имэйл FFP-ийн жагсаалтад алга байна. Оролцох бол Jack багшид хэлээрэй.'})]));return}
  if(MYROLE==='admin')W.appendChild(ffpMembersBox());
  if(!FFP.progLoaded){W.appendChild(h('p',{cls:'muted',text:'Хөтөлбөрийг ачаалж байна…'}));return}
  if(!FFP.prog){
    if(MYROLE==='admin'){var st=h('p',{cls:'status',role:'status'}),fi=h('input',{type:'file',accept:'.json,application/json','aria-label':'ffp-program.json'});
      fi.addEventListener('change',function(){if(fi.files[0])ffpUpload(fi.files[0],st)});
      W.appendChild(h('div',{cls:'box'},[h('h3',{style:'margin:0',text:'Хөтөлбөрийг ачаалах'}),h('p',{style:'margin:0',text:'ffp-program.json файлыг сонгоно уу. Нэг удаа ачаалахад бүх гишүүнд харагдана.'}),fi,st]))}
    else W.appendChild(h('div',{cls:'box'},[h('p',{style:'margin:0',text:'Хөтөлбөр хараахан ачаалагдаагүй байна. Jack багш удахгүй нэмнэ.'})]));
    return}
  var P=FFP.prog,nx=ffpNext(P);
  if(!FFP.sel)FFP.sel=nx?nx.n:P.sessions[P.sessions.length-1].n;
  if(!FFP.week){var cs=ffpSess(FFP.sel);FFP.week=cs?cs.week:1}
  if(nx){var ns=ffpSess(nx.n);W.appendChild(h('div',{cls:'box ffp-next'},[h('span',{cls:'eyebrow',text:'Дараагийн хичээл · '+ffpDate(nx.d)+' · '+(nx.g==='PM'?'Үдээс хойш 16:00':'Өглөө 06:30')}),
    h('h2',{style:'margin:0',text:'Хичээл '+nx.n+' · '+(nx.n%2?'A өдөр':'B өдөр')}),h('p',{style:'margin:0',text:ns.focus}),
    h('div',{},[h('button',{type:'button',cls:'btn gold small',text:'Хичээлийг нээх',onclick:function(){FFP.sel=nx.n;FFP.week=ns.week;ffpRender()}})])]))}
  /* week picker */
  W.appendChild(h('div',{cls:'box'},[h('h3',{style:'margin:0',text:'Улирлын 26 долоо хоног'}),h('div',{cls:'chips ffp-weeks'},P.weeks.map(function(w){
    return h('button',{type:'button',cls:'chip'+(w.week===FFP.week?' on':'')+(w.type==='home'?' home':''),'aria-pressed':w.week===FFP.week?'true':'false',text:'Д'+w.week+(w.type==='home'?' · гэр':''),title:w.title,onclick:function(){FFP.week=w.week;var s=P.sessions.filter(function(x){return x.week===w.week})[0];if(s)FFP.sel=s.n;ffpRender()}})}))]));
  var wk=P.weeks.filter(function(w){return w.week===FFP.week})[0];
  if(wk){var wb=h('div',{cls:'box'},[h('span',{cls:'eyebrow',text:'Долоо хоног '+wk.week+' · '+wk.monday+(wk.caution?' · '+wk.caution:'')}),h('h3',{style:'margin:0',text:wk.title}),h('p',{style:'margin:0',text:wk.summary}),h('p',{cls:'muted',style:'margin:0',text:wk.progression})]);
    var ws=P.sessions.filter(function(s){return s.week===wk.week});
    if(ws.length)wb.appendChild(h('div',{cls:'chips'},ws.map(function(s){return h('button',{type:'button',cls:'btn '+(s.n===FFP.sel?'gold':'line')+' small',text:'Хичээл '+s.n+' ('+s.day+')'+(FFP.logs[s.n]?' ✓':''),onclick:function(){FFP.sel=s.n;ffpRender()}})})));
    else{wb.appendChild(h('p',{style:'margin:0;font-weight:700',text:'Гэрийн долоо хоног: Гэрийн төлөвлөгөө '+(wk.homePlan||'')+'. Заал дахь хичээл байхгүй.'}));
      var hp=(P.homePlans||[]).filter(function(x){return x.plan===wk.homePlan})[0];if(hp)wb.appendChild(ffpHome(hp))}
    W.appendChild(wb)}
  var s=ffpSess(FFP.sel);if(s&&(!wk||s.week===wk.week))W.appendChild(ffpLesson(P,s));
  if(MYROLE==='student')W.appendChild(ffpMine(P));
  W.appendChild(ffpCards(P));
}
function ffpTierTable(rows){
  return h('div',{cls:'tablewrap'},[h('table',{cls:'stand ffp-t'},[h('thead',{},[h('tr',{},[h('th',{text:''}),h('th',{text:'Суурь (F)'}),h('th',{text:'Хөгжүүлэх (D)'}),h('th',{text:'Гүйцэтгэл (P)'})])]),
    h('tbody',{},rows.map(function(r){return h('tr',{},[h('th',{text:r[0]}),h('td',{text:r[1]||''}),h('td',{text:r[2]||''}),h('td',{text:r[3]||''})])}))])]);
}
function ffpLesson(P,s){
  var B=h('article',{cls:'box ffp-lesson'});
  B.appendChild(h('span',{cls:'eyebrow',text:'Загвар хичээл '+s.n+' / 36 · '+(FFPPH[s.phase]||s.phaseName)+' · Үдээс хойш '+ffpDate(s.pmDate)+' · Өглөө '+ffpDate(s.amDate)}));
  B.appendChild(h('h2',{style:'margin:0',text:s.focus}));
  if(s.coachSays)B.appendChild(h('blockquote',{cls:'ffp-say',text:s.coachSays}));
  B.appendChild(h('h3',{text:'Хичээлийн бүтэц (90 мин)'}));
  B.appendChild(h('div',{cls:'tablewrap'},[h('table',{cls:'stand ffp-t'},[h('thead',{},[h('tr',{},[h('th',{text:'Хэсэг'}),h('th',{text:'Мин'}),h('th',{text:'Үдээс хойш'}),h('th',{text:'Өглөө'})])]),
    h('tbody',{},P.frame.map(function(f){return h('tr',{},[h('td',{text:f.part}),h('td',{text:String(f.minutes)}),h('td',{text:f.pm}),h('td',{text:f.am})])}))])]));
  if(s.rehearsal)B.appendChild(h('p',{},[h('b',{text:'Халаалтын давталт: '}),s.rehearsal]));
  if(s.blockA){B.appendChild(h('h3',{text:'A хэсэг · '+s.blockA.skill}));B.appendChild(h('p',{style:'margin:0',text:s.blockA.how}));B.appendChild(ffpTierTable([['Хувилбар',s.blockA.foundation,s.blockA.developing,s.blockA.performance]]))}
  if(s.blockB){B.appendChild(h('h3',{text:'B хэсэг · станцын тойрог'}));B.appendChild(h('p',{cls:'muted',style:'margin:0',text:s.blockB.dose}));
    B.appendChild(ffpTierTable(Object.keys(s.blockB.stations).map(function(k){var x=s.blockB.stations[k];return [k+' '+(FFPST[k]||'')+' · '+x.name,x.foundation,x.developing,x.performance]})))}
  if(s.blockC){B.appendChild(h('h3',{text:'C хэсэг · '+s.blockC.name}));B.appendChild(h('p',{style:'margin:0',text:s.blockC.format}));B.appendChild(h('p',{cls:'muted',style:'margin:0',text:s.blockC.workRest}));
    B.appendChild(ffpTierTable([['Хувилбар',s.blockC.foundation,s.blockC.developing,s.blockC.performance]]))}
  if(s.check)B.appendChild(h('p',{},[h('b',{text:'Бүртгэх зүйл: '}),s.check]));
  if(ffpStaff()&&s.coachNotes)B.appendChild(h('p',{cls:'ffp-note'},[h('b',{text:'Багшид: '}),s.coachNotes]));
  if(MYROLE==='student')B.appendChild(ffpLogForm(s));
  if(ffpStaff())B.appendChild(ffpStaffView(s));
  return B;
}
/* student: save how today's lesson went (own record only; can be corrected later) */
function ffpLogForm(s){
  var L=FFP.logs[s.n]||{},tiers=L.tiers||{},st=h('p',{cls:'status',role:'status'}),id='ffp'+s.n;
  var keys=Object.keys((s.blockB&&s.blockB.stations)||{});
  var f=h('form',{cls:'edform box ffp-log'},[h('h3',{style:'margin:0',text:L.rpe?'✓ Хадгалсан бүртгэл (засаж болно)':'Миний бүртгэл'}),
    h('p',{cls:'muted',style:'margin:0',text:'Зөвхөн та болон багш харна. Өөрийгөө л өмнөхтэйгөө харьцуулна.'}),
    h('div',{cls:'fgrid'},[fSelect(id+'-g','Бүлэг',[['PM','Үдээс хойш'],['AM','Өглөө']],L.grp||'PM'),fSelect(id+'-r','Хэр хүнд байсан бэ (RPE 1–10)',[['','— сонгох —']].concat([1,2,3,4,5,6,7,8,9,10].map(function(n){return [String(n),String(n)]})),L.rpe?String(L.rpe):'')]
      .concat(keys.map(function(k){return fSelect(id+'-'+k,k+' '+(FFPST[k]||''),[['','—'],['F','Суурь (F)'],['D','Хөгжүүлэх (D)'],['P','Гүйцэтгэл (P)']],tiers[k]||'')}))),
    fText(id+'-n','Тэмдэглэл (сонголттой)',L.note||'',{area:true,rows:2,ph:'Юу сайн болсон, юуг дараа анхаарах вэ'})]);
  f.appendChild(h('div',{cls:'editrow'},[h('button',{type:'submit',cls:'btn gold',text:'Хадгалах'}),st]));
  f.addEventListener('submit',function(ev){ev.preventDefault();var r=+val(id+'-r');if(!r){st.className='status err';st.textContent='RPE-ээ сонгоно уу.';return}
    var t={};keys.forEach(function(k){var v=val(id+'-'+k);if(v)t[k]=v});
    st.className='status';st.textContent='Хадгалж байна…';
    db.batch([{op:'set',path:'users/'+ME.uid+'/ffplog/'+s.n,data:{n:s.n,grp:val(id+'-g'),tiers:t,rpe:r,note:$(id+'-n').value.trim().slice(0,1000),at:{__sv:'time'}}}])
      .then(function(){st.textContent='✓ Хадгаллаа.'},function(){st.className='status err';st.textContent='Хадгалж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.'})});
  return f;
}
function ffpStaffView(s){
  var rows=FFP.all.filter(function(x){return x.n===s.n}).map(function(x){var u=USERS[x.uid]||{};return {nm:u.name||u.email||'—',x:x}}).sort(function(a,b){return a.nm.localeCompare(b.nm)});
  var B=h('div',{cls:'box'},[h('h3',{style:'margin:0',text:'Сурагчдын бүртгэл ('+rows.length+')'}),h('p',{cls:'muted',style:'margin:0',text:'Нэрийн дарааллаар. Хэн нэгнийг бусадтай харьцуулахгүй, зөвхөн хувь хүний ахицыг харна.'})]);
  if(rows.length)B.appendChild(h('div',{cls:'tablewrap'},[h('table',{cls:'stand ffp-t'},[h('thead',{},[h('tr',{},[h('th',{text:'Сурагч'}),h('th',{text:'Бүлэг'}),h('th',{text:'RPE'}),h('th',{text:'Станцын шат'}),h('th',{text:'Тэмдэглэл'})])]),
    h('tbody',{},rows.map(function(r){var t=r.x.tiers||{};return h('tr',{},[h('td',{text:r.nm}),h('td',{text:r.x.grp==='AM'?'Өглөө':'Үдээс хойш'}),h('td',{text:String(r.x.rpe||'')}),h('td',{text:Object.keys(t).sort().map(function(k){return k+' '+t[k]}).join(' · ')}),h('td',{text:r.x.note||''})])}))])]));
  return B;
}
function ffpMine(P){
  var ns=Object.keys(FFP.logs).map(Number).sort(function(a,b){return a-b});
  return h('div',{cls:'box'},[h('h3',{style:'margin:0',text:'Миний FFP түүх ('+ns.length+' / '+P.sessions.length+')'}),
    ns.length?h('div',{cls:'chips'},ns.map(function(n){var L=FFP.logs[n];return h('button',{type:'button',cls:'chip',text:'Хичээл '+n+' · RPE '+L.rpe,onclick:function(){var s=ffpSess(n);FFP.sel=n;FFP.week=s?s.week:FFP.week;ffpRender();window.scrollTo(0,0)}})})):h('p',{cls:'muted',style:'margin:0',text:'Хичээлийн дараа "Миний бүртгэл"-ийг бөглөөрэй.'})]);
}
function ffpCards(P){
  var d=h('details',{cls:'box'},[h('summary',{},[h('b',{text:'Дасгалын картууд ('+P.exerciseCards.length+')'})])]);
  P.exerciseCards.forEach(function(c){d.appendChild(h('div',{cls:'ffp-card'},[h('h4',{style:'margin:0',text:c.name+' · '+c.pattern+(c.proposed?' (санал)':'')}),
    h('ol',{},c.steps.map(function(x){return h('li',{text:x})})),h('p',{style:'margin:0'},[h('b',{text:'Хялбар: '}),c.easier,' ',h('b',{text:'Хэцүү: '}),c.harder]),h('p',{cls:'muted',style:'margin:0',text:'Анхаар: '+c.watch})]))});
  return d;
}
function ffpHome(hp){
  var T=hp.table||[];
  return h('div',{cls:'ffp-home'},[h('h4',{style:'margin:0',text:hp.title})].concat((hp.notes||[]).map(function(n){return h('p',{style:'margin:0',text:n})}),
    T.length?[h('div',{cls:'tablewrap'},[h('table',{cls:'stand ffp-t'},[h('thead',{},[h('tr',{},T[0].map(function(c){return h('th',{text:c})}))]),h('tbody',{},T.slice(1).map(function(r){return h('tr',{},r.map(function(c,i){return h(i?'td':'th',{text:c})}))}))])])]:[]));
}

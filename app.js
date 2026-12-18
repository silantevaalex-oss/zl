import {STATIONS,UNITS,PRIOS,stationOf,dropForeign,dstr,addDays,shortDate,longDate,num,fmtQty,normName,key,makeItem,touch,
  tasksForToday,tasksForDate,mergeRemote,purgeOld,buildHistory,buildText,makeCode,normCode,showCode} from './js/core.js';
import {pushItems,pullItems,whoami,issueCodes,getCodes} from './js/sync.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS='zl_state_v2';
const todayStr=()=>dstr(new Date());

/* ---------- состояние ---------- */
const dirty=new Set();
let S={items:{},cursor:0,kitchen:'',device:'',station:'',tab:'today',planDate:'',lastSt:'zc',lastSync:0,role:'admin',codes:{}};
try{
  const raw=JSON.parse(localStorage.getItem(LS)||'null');
  if(raw&&typeof raw==='object'){S={...S,...raw,items:raw.items&&typeof raw.items==='object'?raw.items:{}};(raw.dirty||[]).forEach(id=>dirty.add(id))}
}catch{}
delete S.dirty;
if(!S.codes||typeof S.codes!=='object')S.codes={};
if(S.role!=='admin'&&!STATIONS.some(s=>s.id===S.role))S.role='admin';
// цеховой аккаунт: видит и вводит только свой цех
const isRestricted=()=>!!S.kitchen&&S.role!=='admin';
if(isRestricted())dropForeign(S.items,dirty,S.role);
if(!S.planDate||S.planDate<todayStr())S.planDate=addDays(todayStr(),1);
purgeOld(S.items);

function save(){
  try{localStorage.setItem(LS,JSON.stringify({...S,dirty:[...dirty]}));return true}
  catch{toast('Не удалось сохранить на телефоне — проверьте память');return false}
}
function changed(item){touch(item);S.items[item.id]=item;dirty.add(item.id);save();render();schedule()}

function toast(t,ms=2600){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),ms)}

/* ---------- отрисовка ---------- */
function tagsOf(i,showSt,today,mode){
  let t='';
  if(i.prio==2)t+='<span class="tag s">СРОЧНО</span>';else if(i.prio==1)t+='<span class="tag w">ВАЖНО</span>';
  if(showSt)t+='<span class="tag st">'+stationOf(i.st).short+'</span>';
  if(mode=='today'&&i.date<today&&!i.done)t+='<span class="tag old">с '+shortDate(i.date)+'</span>';
  return t?'<div>'+t+'</div>':'';
}
function row(i,mode,today,showSt){
  const parts=[];
  if(i.done)parts.push('Сделано'+(i.doneBy?' · '+esc(i.doneBy):'')+(i.doneAt?' · '+new Date(i.doneAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''));
  else{
    if(i.fact>0)parts.push('<span class="fact">Сделано '+fmtQty(i.fact)+' из '+fmtQty(i.qty)+' '+esc(i.unit)+'</span>');
    if(i.note)parts.push(esc(i.note));
  }
  let sub=parts.join(' · ');
  if(i.cnote)sub+=(sub?'<br>':'')+'💬 '+esc(i.cnote);
  return '<div role="button" tabindex="0" aria-pressed="'+(i.done?'true':'false')+'" aria-label="'+esc(i.name)+(i.done?' — выполнено':' — не выполнено')+'" class="task p'+i.prio+(i.done?' done':'')+'" data-id="'+esc(i.id)+'"><span class="chk" aria-hidden="true">✓</span><span class="nm">'+tagsOf(i,showSt,today,mode)+'<b>'+esc(i.name)+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><span class="qty">'+fmtQty(i.qty)+'<small>'+esc(i.unit)+'</small></span>'+(mode=='today'?'<span class="more" data-more aria-label="Подробнее">⋯</span>':'')+'</div>';
}

function renderChips(list,today){
  const all=list;
  const cnt=id=>all.filter(i=>(!id||i.st===id)&&(S.tab=='plan'||!i.done)).length;
  const mk=(id,label)=>'<button type="button" data-st="'+id+'" class="'+(S.station===id?'on':'')+'">'+label+'<small>'+cnt(id)+'</small></button>';
  $('#stations').innerHTML=mk('','Все')+STATIONS.map(s=>mk(s.id,s.short)).join('');
}

function render(){
  const today=todayStr();
  if(S.planDate<today)S.planDate=addDays(today,1);
  const isToday=S.tab=='today';
  const lock=isRestricted();
  if(lock)S.station=S.role;
  $('#stations').style.display=lock?'none':'';
  const pre=lock?stationOf(S.role).name+' · ':'';
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab==S.tab));
  const tomorrow=addDays(today,1);
  $('.tabs [data-tab=plan] small').textContent=S.planDate==tomorrow?'на завтра':'на '+shortDate(S.planDate);
  $('#eyebrow').textContent=pre+(isToday?'Сегодня · что делать':(S.planDate==tomorrow?'План на завтра':S.planDate==today?'План на сегодня':'План на день'));
  $('#title').textContent=longDate(isToday?today:S.planDate);

  const base=isToday?tasksForToday(S.items,today,''):tasksForDate(S.items,S.planDate,'');
  renderChips(base,today);
  const list=S.station?base.filter(i=>i.st===S.station):base;
  const stName=S.station?stationOf(S.station).name:'';
  let h='';

  if(isToday){
    const open=list.filter(i=>!i.done),done=list.filter(i=>i.done),total=list.length;
    if(!total){
      h+='<div class="empty"><b>На сегодня заготовок нет</b>'+(S.station?'Для цеха «'+esc(stName)+'». ':'')+'Список составляется вечером на вкладке «План».</div>';
    }else{
      const pct=Math.round(done.length/total*100);
      h+='<div class="progress"><div class="t"><span>'+(open.length?'Осталось сделать: '+open.length:'Всё сделано 👍')+'</span><span>'+done.length+' из '+total+'</span></div><div class="bar"><i style="width:'+pct+'%"></i></div></div>';
      h+=open.map(i=>row(i,'today',today,!S.station)).join('');
      if(done.length)h+='<div class="donehead"><span>Сделано</span><span>'+done.length+'</span></div>'+done.map(i=>row(i,'today',today,!S.station)).join('');
    }
    h+='<button class="link" type="button" data-act="addToday">+ Добавить заготовку на сегодня</button>';
  }else{
    const tm=addDays(today,1),custom=S.planDate!=today&&S.planDate!=tm;
    h+='<div class="dayrow"><button type="button" data-act="d0" class="'+(S.planDate==today?'on':'')+'">Сегодня</button><button type="button" data-act="d1" class="'+(S.planDate==tm?'on':'')+'">Завтра</button><label style="'+(custom?'background:var(--accent-soft);border-color:var(--accent)':'')+'"><input type="date" id="pd" value="'+S.planDate+'" min="'+today+'"></label></div>';
    h+='<button class="cta" type="button" data-act="add"><span>+</span>Добавить заготовку</button>';
    if(!list.length){
      const prev=tasksForDate(S.items,addDays(S.planDate,-1),S.station);
      h+='<div class="empty"><b>Список пуст</b>Запишите, что нужно приготовить, — утром сотрудник увидит это на вкладке «Сегодня».</div>';
      if(prev.length)h+='<button class="link" type="button" data-act="repeat">Повторить список за '+shortDate(addDays(S.planDate,-1))+' ('+prev.length+')</button>';
    }else{
      if(S.station)h+=list.map(i=>row(i,'plan',today,false)).join('');
      else for(const s of STATIONS){
        const ls=list.filter(i=>i.st===s.id);if(!ls.length)continue;
        h+='<div class="grp"><span>'+s.name+'</span><span>'+ls.length+'</span></div>'+ls.map(i=>row(i,'plan',today,false)).join('');
      }
      h+='<button class="link" type="button" data-act="share">Поделиться списком</button>';
    }
  }
  const m=$('#main');m.className=isToday?'':'plan';m.innerHTML=h;
  renderSync();
}

/* ---------- действия ---------- */
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;save();render();scrollTo(0,0)});
$('#stations').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;S.station=b.dataset.st;save();render()};

$('#main').addEventListener('keydown',e=>{const t=e.target.closest('.task');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.click()}});
$('#main').onclick=e=>{
  const t=e.target.closest('.task');
  if(t){
    const i=S.items[t.dataset.id];if(!i)return;
    if(S.tab=='today'&&e.target.closest('[data-more]')){openTask(i.id);return}
    if(S.tab=='today'){
      i.done=!i.done;i.doneAt=i.done?Date.now():0;i.doneBy=i.done?S.device:'';
      if(!i.done)i.fact=0;
      navigator.vibrate&&navigator.vibrate(12);changed(i);
    }else openItem(i.id);
    return;
  }
  const a=e.target.closest('[data-act]');if(!a)return;
  const act=a.dataset.act,today=todayStr();
  if(act=='add')openItem(null,S.planDate);
  else if(act=='addToday')openItem(null,today);
  else if(act=='d0'){S.planDate=today;save();render()}
  else if(act=='d1'){S.planDate=addDays(today,1);save();render()}
  else if(act=='repeat')repeatPrev();
  else if(act=='share')shareList();
};
$('#main').onchange=e=>{
  if(e.target.id=='pd'&&e.target.value&&e.target.value>=todayStr()){S.planDate=e.target.value;save();render()}
};

function repeatPrev(){
  const prev=tasksForDate(S.items,addDays(S.planDate,-1),S.station);
  prev.forEach(p=>{const n=makeItem({...p,date:S.planDate});S.items[n.id]=n;dirty.add(n.id)});
  save();render();schedule();toast('Скопировано заготовок: '+prev.length);
}
async function shareList(){
  const text=buildText(S.items,S.planDate);
  try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);toast('Список скопирован')}}
  catch(e){if(e&&e.name!='AbortError')toast('Не удалось поделиться')}
}

/* ---------- форма заготовки ---------- */
const F={id:null,st:'zc',unit:'кг',prio:0,date:''};
const QUICK={'кг':['0,5','1','2','3','5','10'],'л':['1','2','3','5','10'],'шт':['5','10','20','30','50'],'порц':['5','10','20','30','50'],'гн':['1','2','3','4','5']};
const stepOf=u=>u=='кг'||u=='л'?.5:1;
function segFill(id,items,sel,attr){
  $(id).innerHTML=items.map(x=>'<button type="button" data-v="'+x.v+'" class="'+(String(x.v)===String(sel)?'on':'')+'">'+x.t+'</button>').join('');
}
function drawForm(){
  segFill('#fSt',STATIONS.map(s=>({v:s.id,t:s.short})),F.st);
  segFill('#fUnit',UNITS.map(u=>({v:u,t:u})),F.unit);
  segFill('#fPrio',PRIOS.map(p=>({v:p.v,t:p.name})),F.prio);
  $('#fQuick').innerHTML=(QUICK[F.unit]||[]).map(q=>'<button type="button" data-q="'+q+'">'+q+'</button>').join('');
}
$('#fSt').onclick=e=>{const b=e.target.closest('button');if(b){F.st=b.dataset.v;drawForm()}};
$('#fUnit').onclick=e=>{const b=e.target.closest('button');if(b){F.unit=b.dataset.v;drawForm()}};
$('#fPrio').onclick=e=>{const b=e.target.closest('button');if(b){F.prio=+b.dataset.v;drawForm()}};
$('#fQuick').onclick=e=>{const b=e.target.closest('button');if(b)$('#fQty').value=b.dataset.q};
const bump=d=>{const v=Math.max(0,num($('#fQty').value)+d*stepOf(F.unit));$('#fQty').value=v>0?fmtQty(v):''};
$('#qMinus').onclick=()=>bump(-1);$('#qPlus').onclick=()=>bump(1);
$('#fName').oninput=()=>{
  if(F.id)return;
  const h=buildHistory(S.items)[key($('#fName').value)];
  if(h){F.st=isRestricted()?S.role:h.st;F.unit=h.unit;if(!$('#fQty').value)$('#fQty').value=fmtQty(h.qty);drawForm()}
};
$('#fName').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();$('#fQty').focus()}};
$('#fQty').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();$('#fNote').focus()}};
$('#fNote').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();submit(false)}};

function openItem(id,date){
  const i=id?S.items[id]:null;
  F.id=id;
  F.st=isRestricted()?S.role:i?i.st:(S.station||S.lastSt);F.unit=i?i.unit:'кг';F.prio=i?i.prio:0;
  $('#itemSheet').classList.toggle('edit',!!i);
  $('#itemSheet').classList.toggle('lock',isRestricted());
  $('#itemTitle').textContent=i?'Изменить заготовку':'Новая заготовка';
  $('#fDate').value=i?i.date:date;$('#fDate').min=i&&i.date<todayStr()?i.date:todayStr();
  $('#fName').value=i?i.name:'';$('#fQty').value=i?fmtQty(i.qty):'';$('#fNote').value=i?i.note:'';
  $('#fOk').textContent=i?'Сохранить':'Готово';
  $('#names').innerHTML=Object.values(buildHistory(S.items)).sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(h=>'<option value="'+esc(h.name)+'">').join('');
  drawForm();$('#itemSheet').classList.add('on');
  if(!i)setTimeout(()=>$('#fName').focus(),250);
}
const closeItem=()=>$('#itemSheet').classList.remove('on');
$('#fCancel').onclick=closeItem;
$('#itemSheet').onclick=e=>{if(e.target.id=='itemSheet')closeItem()};

function submit(keepOpen){
  if(isRestricted())F.st=S.role;
  const name=normName($('#fName').value),qty=num($('#fQty').value),date=$('#fDate').value||S.planDate;
  if(!name){toast('Введите название заготовки');$('#fName').focus();return}
  if(!(qty>0)){toast('Укажите количество');$('#fQty').focus();return}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||(!F.id&&date<todayStr())){toast('Выберите корректную дату не раньше сегодняшнего дня');$('#fDate').focus();return}
  const note=normName($('#fNote').value);
  if(F.id){
    const i=S.items[F.id];
    Object.assign(i,{st:F.st,name,qty,unit:F.unit,prio:F.prio,date,note});
    changed(i);closeItem();return;
  }
  const dup=Object.values(S.items).find(x=>!x.del&&x.date==date&&x.st==F.st&&key(x.name)==key(name)&&x.unit==F.unit);
  if(dup){
    dup.qty=Math.round((dup.qty+qty)*1000)/1000;dup.prio=Math.max(dup.prio,F.prio);
    if(dup.done){dup.done=false;dup.doneAt=0;dup.doneBy=''}
    if(note)dup.note=note;
    changed(dup);toast('Добавлено к существующей: '+fmtQty(dup.qty)+' '+dup.unit);
  }else{
    const n=makeItem({st:F.st,name,qty,unit:F.unit,prio:F.prio,date,note});
    S.items[n.id]=n;dirty.add(n.id);save();render();schedule();
  }
  S.lastSt=F.st;save();
  if(keepOpen){
    $('#fName').value='';$('#fQty').value='';$('#fNote').value='';F.prio=0;drawForm();
    toast('Добавлено: '+name);$('#fName').focus();
  }else closeItem();
}
$('#fOk').onclick=()=>submit(false);
$('#fMore').onclick=()=>submit(true);
$('#fDel').onclick=()=>{
  if(!F.id||!confirm('Удалить эту заготовку?'))return;
  const i=S.items[F.id];i.del=true;changed(i);closeItem();
};


/* ---------- подробности задачи: сколько сделано, комментарий, перенос ---------- */
let T=null;
function openTask(id){
  const i=S.items[id];if(!i)return;T=id;
  $('#tName').textContent=i.name;
  $('#tInfo').textContent='План: '+fmtQty(i.qty)+' '+i.unit+' · '+stationOf(i.st).name+(i.note?' · '+i.note:'');
  $('#tFact').value=i.fact>0?fmtQty(i.fact):'';$('#tNote').value=i.cnote||'';
  $('#taskSheet').classList.add('on');
}
const closeTask=()=>{$('#taskSheet').classList.remove('on');T=null};
const tBump=d=>{const i=S.items[T];if(!i)return;const v=Math.max(0,num($('#tFact').value)+d*stepOf(i.unit));$('#tFact').value=v>0?fmtQty(v):''};
$('#tMinus').onclick=()=>tBump(-1);$('#tPlus').onclick=()=>tBump(1);
$('#tAll').onclick=()=>{const i=S.items[T];if(i)$('#tFact').value=fmtQty(i.qty)};
$('#tCancel').onclick=closeTask;
$('#taskSheet').onclick=e=>{if(e.target.id=='taskSheet')closeTask()};
$('#tOk').onclick=()=>{
  const i=S.items[T];if(!i)return;
  const f=Math.min(i.qty,Math.max(0,num($('#tFact').value)));
  i.fact=f;i.cnote=normName($('#tNote').value);
  const full=f>=i.qty;
  if(full&&!i.done){i.done=true;i.doneAt=Date.now();i.doneBy=S.device}
  else if(!full&&i.done){i.done=false;i.doneAt=0;i.doneBy=''}
  changed(i);closeTask();
};
$('#tTomorrow').onclick=()=>{
  const i=S.items[T];if(!i)return;
  const tm=addDays(todayStr(),1),f=Math.min(i.qty,Math.max(0,num($('#tFact').value))),cn=normName($('#tNote').value);
  if(f>=i.qty){
    Object.assign(i,{fact:i.qty,cnote:cn,done:true,doneAt:Date.now(),doneBy:S.device});
    toast('Вся заготовка выполнена');
  }else if(f>0){
    // сделанная часть остаётся за сегодня, остаток переносится на завтра
    const rest=makeItem({st:i.st,name:i.name,qty:Math.round((i.qty-f)*1000)/1000,unit:i.unit,prio:i.prio,date:tm,note:i.note});
    S.items[rest.id]=rest;dirty.add(rest.id);
    Object.assign(i,{qty:f,fact:f,cnote:cn,done:true,doneAt:Date.now(),doneBy:S.device});
    toast('Остаток '+fmtQty(rest.qty)+' '+i.unit+' перенесён на завтра');
  }else{
    Object.assign(i,{date:tm,fact:0,cnote:cn,done:false,doneAt:0,doneBy:''});
    toast('Перенесено на завтра');
  }
  changed(i);closeTask();
};

/* ---------- синхронизация ---------- */
let syncing=false,again=false,timer=null,status='off',errMsg='';
function setStatus(s,msg=''){status=s;errMsg=msg;renderSync()}
function renderSync(){
  const s=!S.kitchen?'off':syncing?'spin':status=='err'?'err':dirty.size?'wait':'ok';
  $('#dot').className='dot '+({ok:'ok',wait:'wait',err:'err',spin:'spin',off:''}[s]);
  $('#syncTxt').textContent={off:'Подключить',ok:'Синхр.',wait:'Не отправлено',err:'Нет связи',spin:'Синхр…'}[s];
  if($('#setSheet').classList.contains('on'))renderSettings();
}
function schedule(){if(!S.kitchen)return;clearTimeout(timer);timer=setTimeout(sync,700);renderSync()}

function clean(d){
  if(!d||typeof d!=='object'||typeof d.id!=='string'||!d.id||!STATIONS.some(s=>s.id===d.st)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(d.date||'')||!Number.isFinite(Date.parse(d.date+'T00:00:00Z'))||!Number.isFinite(d.ts))return null;
  const name=normName(d.name),qty=num(d.qty);
  if(!name||!(qty>0))return null;
  return{id:d.id,st:d.st,name,qty,unit:UNITS.includes(d.unit)?d.unit:'кг',prio:[0,1,2].includes(d.prio)?d.prio:0,
    date:d.date,note:normName(d.note),done:!!d.done,doneBy:normName(d.doneBy),doneAt:Number(d.doneAt)||0,fact:Math.min(qty,Math.max(0,num(d.fact))),cnote:normName(d.cnote),del:!!d.del,ts:d.ts};
}

async function sync(){
  if(!S.kitchen)return;
  if(syncing){again=true;return}
  syncing=true;setStatus('spin');
  try{
    const ids=[...dirty];
    for(let n=0;n<ids.length;n+=200){
      const chunk=ids.slice(n,n+200).map(id=>S.items[id]).filter(it=>it&&(!isRestricted()||it.st===S.role));
      if(chunk.length)await pushItems(S.kitchen,chunk);
      chunk.forEach(it=>{if(S.items[it.id]&&S.items[it.id].ts===it.ts)dirty.delete(it.id)});
    }
    let updates=0,calls=0;
    for(;;){
      // небольшое перекрытие по курсору: транзакции других устройств могут завершиться позже, чем мы прочитали
      const rows=await pullItems(S.kitchen,Math.max(0,S.cursor-200));
      for(const r of rows){
        const d=clean(r.data);if(!d)continue;
        const had=S.items[d.id];
        if(mergeRemote(S.items,dirty,d)&&!d.del&&(!had||had.ts<d.ts))updates++;
        S.cursor=Math.max(S.cursor,Number(r.srv)||0);
      }
      if(rows.length<2000||++calls>10)break;
    }
    if(isRestricted())dropForeign(S.items,dirty,S.role); // заготовки, ушедшие в другой цех
    S.lastSync=Date.now();purgeOld(S.items);save();status='ok';
    syncing=false;render();
    if(updates)toast('Обновлено с другого телефона: '+updates);
  }catch(e){
    syncing=false;save();setStatus('err',e&&e.name=='AbortError'?'долгий ответ сервера':String(e&&e.message||e));
  }finally{
    syncing=false;
    if(again){again=false;schedule()}
  }
}
setInterval(()=>{if(document.visibilityState=='visible'&&S.kitchen)sync()},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible'){render();sync()}});
addEventListener('online',()=>sync());

/* ---------- настройки / подключение кухни ---------- */
const roleName=r=>r=='admin'?'Администратор (все цеха)':stationOf(r).name;
const appLink=()=>location.origin+location.pathname;
function renderSettings(){
  const el=$('#setBody');
  if(el.contains(document.activeElement)&&document.activeElement.tagName=='INPUT')return; // не сбиваем ввод
  const name='<label for="dev">Ваше имя (видно, кто что сделал)</label><input id="dev" value="'+esc(S.device)+'" placeholder="Например, Иван" autocomplete="off">';
  if(!S.kitchen){
    el.innerHTML='<p class="note">Подключите кухню — и списки будут общими на всех телефонах (iPhone и Android). Администратор видит все цеха, каждый цех — только свои заготовки.</p>'+name+
      '<button class="cta" id="mk" type="button">Создать кухню (я администратор)</button>'+
      '<label for="jc">Или введите код, который вам дали</label><input id="jc" placeholder="XXXXX-XXXXX" autocapitalize="characters" autocomplete="off"><div class="row2"><button class="btn1" id="jn" type="button">Войти по коду</button></div>';
    return;
  }
  const t=S.lastSync?new Date(S.lastSync).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'ещё не было';
  let h='<div class="kv"><span>Вы вошли как</span><span class="role">'+esc(roleName(S.role))+'</span></div>';
  if(S.role=='admin'){
    h+='<p class="note">Каждому цеху выдайте его код: человек введёт его под кнопкой «Подключить» и будет видеть и вводить только заготовки своего цеха.</p>';
    h+=STATIONS.map(s=>'<div class="coderow"><div><b>'+s.name+'</b><span>'+(S.codes[s.id]?showCode(S.codes[s.id]):'…')+'</span></div><button class="pri" data-share="'+s.id+'" type="button">Отправить</button><button data-new="'+s.id+'" type="button">Новый</button></div>').join('');
    h+='<div class="coderow"><div><b>Код администратора (все цеха)</b><span>'+showCode(S.kitchen)+'</span></div><button class="pri" data-share="admin" type="button">Отправить</button></div>';
  }
  h+=name+'<div class="kv"><span>Последняя синхронизация</span><b>'+t+'</b></div><div class="kv"><span>Ждёт отправки</span><b>'+dirty.size+'</b></div>'+
    (status=='err'?'<div class="kv"><span>Ошибка</span><b style="color:var(--bad)">'+esc(errMsg)+'</b></div>':'')+
    '<div class="row2"><button class="btn2" id="sn" type="button">Синхронизировать сейчас</button></div><button class="del" style="display:block" id="lv" type="button">Отключиться от кухни</button>';
  el.innerHTML=h;
}
async function ensureCodes(){
  if(!S.kitchen||S.role!=='admin'||ensureCodes.busy)return;
  ensureCodes.busy=true;
  try{
    const have=(await getCodes(S.kitchen))||{},miss={};
    for(const s of STATIONS)if(!have[s.id])miss[s.id]=makeCode();
    if(Object.keys(miss).length){await issueCodes(S.kitchen,miss);Object.assign(have,miss)}
    S.codes=have;save();renderSettings();
  }catch{}finally{ensureCodes.busy=false}
}
$('#syncBtn').onclick=()=>{renderSettings();$('#setSheet').classList.add('on');ensureCodes()};
$('#setClose').onclick=()=>$('#setSheet').classList.remove('on');
$('#setSheet').onclick=e=>{if(e.target.id=='setSheet')$('#setSheet').classList.remove('on')};
$('#setBody').onchange=e=>{if(e.target.id=='dev'){S.device=normName(e.target.value);save()}};

async function sendText(text,okMsg){
  try{
    if(navigator.share)await navigator.share({text});
    else{await navigator.clipboard.writeText(text);toast(okMsg||'Скопировано')}
  }catch(err){if(err&&err.name!='AbortError')toast('Не удалось отправить — перепишите код вручную')}
}
$('#setBody').onclick=async e=>{
  const id=e.target.id,shareBtn=e.target.closest('[data-share]'),newBtn=e.target.closest('[data-new]');
  if(id=='mk'){
    const b=e.target;b.disabled=true;
    const K=makeCode(),codes={};STATIONS.forEach(s=>codes[s.id]=makeCode());
    try{
      await issueCodes(K,codes);
      S.device=normName($('#dev').value);S.kitchen=K;S.role='admin';S.codes=codes;S.cursor=0;
      Object.keys(S.items).forEach(k=>dirty.add(k));save();renderSettings();render();sync();
    }catch{toast('Нет связи с сервером. Проверьте интернет.',3500);b.disabled=false}
  }else if(id=='jn'){
    const code=normCode($('#jc').value);
    if(code.length!=10){toast('Код состоит из 10 символов');return}
    const b=e.target;b.disabled=true;b.textContent='Проверяем…';
    try{
      const who=await whoami(code),role=who&&who.role;
      if(!role){toast('Кухня с таким кодом не найдена. Проверьте код.',4000);return}
      if(role!=='admin'){
        const foreign=Object.values(S.items).filter(x=>x.st!==role).length;
        if(foreign&&!confirm('На этом телефоне есть заготовки других цехов ('+foreign+'). Для цеха «'+stationOf(role).name+'» они будут убраны с телефона. Продолжить?'))return;
        dropForeign(S.items,dirty,role);
      }
      S.device=normName($('#dev').value)||S.device;S.kitchen=code;S.role=role;S.codes={};S.cursor=0;
      Object.keys(S.items).forEach(k=>dirty.add(k));save();renderSettings();render();sync();ensureCodes();
    }catch{toast('Нет связи с сервером. Проверьте интернет.',3500)}
    finally{b.disabled=false;b.textContent='Войти по коду'}
  }else if(shareBtn){
    const r=shareBtn.dataset.share,code=r=='admin'?S.kitchen:S.codes[r];
    if(!code){toast('Код ещё готовится, подождите секунду');return}
    sendText('Код для приложения «Заготовки» ('+(r=='admin'?'администратор':stationOf(r).name)+'): '+showCode(code)+'\nОткрыть приложение: '+appLink()+'\nВ приложении: значок вверху → «Войти по коду».','Скопировано. Вставьте в сообщение.');
  }else if(newBtn){
    const r=newBtn.dataset.new;
    if(!confirm('Выдать новый код для цеха «'+stationOf(r).name+'»? Старый код перестанет работать.'))return;
    const code=makeCode();
    try{await issueCodes(S.kitchen,{[r]:code});S.codes[r]=code;save();renderSettings();toast('Новый код готов — отправьте его цеху')}
    catch{toast('Нет связи с сервером',3000)}
  }else if(id=='sn'){sync()}
  else if(id=='lv'){
    if(dirty.size&&!confirm('Не отправлено записей: '+dirty.size+'. Они останутся только на этом телефоне. Отключиться?'))return;
    if(!dirty.size&&!confirm('Отключиться от кухни? Данные на этом телефоне сохранятся.'))return;
    S.kitchen='';S.role='admin';S.codes={};S.cursor=0;dirty.clear();save();renderSettings();render();
  }
};

render();
if(S.kitchen)sync();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

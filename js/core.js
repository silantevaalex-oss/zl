// Чистая логика приложения «Заготовки»: без DOM и сети, покрыта тестами.
export const STATIONS=[
  {id:'hc',short:'ХЦ',name:'Холодный цех'},
  {id:'p',short:'П',name:'Плита'},
  {id:'t',short:'Т',name:'Тепан'},
  {id:'zc',short:'ЗЦ',name:'Заготовочный цех'}
];
export const UNITS=['кг','шт','л','порц','гн'];
export const PRIOS=[{v:0,name:'Обычный'},{v:1,name:'Важно'},{v:2,name:'Срочно'}];
const PURGE_MS=45*86400000;

export const stationOf=id=>STATIONS.find(s=>s.id===id)||STATIONS[3];
export const pad=n=>String(n).padStart(2,'0');
export const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const addDays=(s,n)=>{const [y,m,d]=s.split('-').map(Number);return dstr(new Date(y,m-1,d+n))};
export const shortDate=s=>{const [,m,d]=s.split('-');return d+'.'+m};
export function longDate(s){
  const [y,m,d]=s.split('-').map(Number);
  const t=new Date(y,m-1,d).toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  return t.charAt(0).toUpperCase()+t.slice(1);
}
export const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(n)?n:0};
export const fmtQty=n=>String(+(+n).toFixed(3)).replace('.',',');
export const normName=s=>String(s||'').trim().replace(/\s+/g,' ');
export const key=s=>normName(s).toLocaleLowerCase('ru-RU');

export function newId(){
  if(globalThis.crypto&&crypto.randomUUID)return crypto.randomUUID();
  return Date.now().toString(36)+Math.random().toString(36).slice(2,10);
}

/** Любое изменение записи: ts всегда строго растёт — по нему решается конфликт при синхронизации. */
export function touch(item,now=Date.now()){item.ts=Math.max(now,(item.ts||0)+1);return item}

export function makeItem(f,now=Date.now()){
  return touch({
    id:newId(),st:f.st,name:normName(f.name),qty:num(f.qty),unit:f.unit||'кг',
    prio:[0,1,2].includes(f.prio)?f.prio:0,date:f.date,note:normName(f.note),
    done:false,doneBy:'',doneAt:0,fact:0,cnote:'',del:false,ts:0
  },now);
}

/** Сортировка: срочные выше, затем по цеху, затем по названию. Выполненные — в конец, свежие сверху. */
export function cmpTasks(a,b){
  if(a.done!==b.done)return a.done?1:-1;
  if(a.done)return (b.doneAt||0)-(a.doneAt||0);
  if(a.prio!==b.prio)return b.prio-a.prio;
  if(a.date!==b.date)return a.date<b.date?-1:1;
  const sa=STATIONS.findIndex(s=>s.id===a.st),sb=STATIONS.findIndex(s=>s.id===b.st);
  if(sa!==sb)return sa-sb;
  return a.name.localeCompare(b.name,'ru');
}

/** Что показывать работнику сегодня: задачи на сегодня + невыполненные с прошлых дней. */
export function tasksForToday(items,today,st){
  return Object.values(items).filter(i=>!i.del&&(!st||i.st===st)&&(i.date===today||(i.date<today&&!i.done))).sort(cmpTasks);
}
export function tasksForDate(items,date,st){
  return Object.values(items).filter(i=>!i.del&&i.date===date&&(!st||i.st===st)).sort(cmpTasks);
}

/** Слияние чужой записи: побеждает та, у которой ts больше. */
export function mergeRemote(items,dirty,remote){
  const l=items[remote.id];
  const localTransferTombstone=!!l&&!!l.del&&!l.name&&!(l.qty>0);
  const remoteFullRecord=!remote.del&&!!remote.name&&remote.qty>0;
  if(!l||remote.ts>l.ts||(localTransferTombstone&&remoteFullRecord&&remote.ts===l.ts)){
    items[remote.id]=remote;dirty.delete(remote.id);return true;
  }
  return false;
}

export function purgeOld(items,now=Date.now()){
  for(const [id,i] of Object.entries(items))if(i.del&&now-i.ts>PURGE_MS)delete items[id];
}

/** Подсказки: последнее значение цеха/ед./кол-ва для названия. */
export function buildHistory(items){
  const h={};
  for(const i of Object.values(items)){
    if(i.del)continue;
    const k=key(i.name);
    if(!h[k]||i.ts>h[k].ts)h[k]={name:i.name,st:i.st,unit:i.unit,qty:i.qty,ts:i.ts};
  }
  return h;
}

export function buildText(items,date){
  const out=['ЗАГОТОВКИ — '+longDate(date)];
  for(const s of STATIONS){
    const ls=tasksForDate(items,date,s.id);
    if(!ls.length)continue;
    out.push('','■ '+s.name.toUpperCase());
    for(const i of ls)out.push((i.prio==2?'🔴 ':i.prio==1?'🟠 ':'• ')+i.name+' — '+fmtQty(i.qty)+' '+i.unit+(i.note?' ('+i.note+')':''));
  }
  return out.join('\n');
}

/** Для цеховых аккаунтов: оставляем на телефоне только заготовки своего цеха. */
export function dropForeign(items,dirty,role){
  let n=0;
  for(const [id,i] of Object.entries(items))if(i.st!==role){delete items[id];dirty.delete(id);n++}
  return n;
}

export function makeCode(rand=n=>{const a=new Uint32Array(n);crypto.getRandomValues(a);return a}){
  const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789',r=rand(10);let s='';
  for(let i=0;i<10;i++)s+=A[r[i]%A.length];
  return s;
}
export const normCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export const showCode=c=>c.slice(0,5)+'-'+c.slice(5);


/** Validate records received from sync. A transfer tombstone intentionally contains no task details. */
export function cleanRemote(d){
  if(!d||typeof d!=='object'||typeof d.id!=='string'||!d.id||!STATIONS.some(s=>s.id===d.st)||!Number.isFinite(d.ts))return null;
  const name=normName(d.name),qty=num(d.qty);
  const transferTombstone=!!d.del&&!name&&!(qty>0);
  const parsed=Date.parse(String(d.date||'')+'T00:00:00Z');
  const dateValid=Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===d.date;
  if(!transferTombstone&&(!dateValid||!name||!(qty>0)))return null;
  return{id:d.id,st:d.st,name,qty,unit:UNITS.includes(d.unit)?d.unit:'кг',prio:[0,1,2].includes(d.prio)?d.prio:0,
    date:transferTombstone?'':d.date,note:normName(d.note),done:!!d.done,doneBy:normName(d.doneBy),doneAt:Number(d.doneAt)||0,
    fact:Math.min(qty,Math.max(0,num(d.fact))),cnote:normName(d.cnote),del:!!d.del,ts:d.ts};
}

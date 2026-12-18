import test from 'node:test';
import assert from 'node:assert/strict';
import {makeItem,touch,cmpTasks,tasksForToday,tasksForDate,mergeRemote,addDays,buildText,makeCode,normCode,showCode,fmtQty,buildHistory,purgeOld} from '../js/core.js';

const mk=(o={})=>makeItem({st:'hc',name:'Лук',qty:2,unit:'кг',prio:0,date:'2026-12-19',...o},1000);

test('ts строго растёт при правках',()=>{const i=mk();const a=i.ts;touch(i,500);assert.ok(i.ts>a)});
test('приоритет: срочные выше, выполненные в конце',()=>{
  const a=mk({name:'А'}),b=mk({name:'Б',prio:2}),c=mk({name:'В',prio:1}),d=mk({name:'Г',prio:2});d.done=true;d.doneAt=5;
  assert.deepEqual([a,b,c,d].sort(cmpTasks).map(x=>x.name),['Б','В','А','Г']);
});
test('сегодня: задачи на сегодня + невыполненные старые, без удалённых',()=>{
  const items={};
  for(const i of [mk({date:'2026-12-19',name:'сегодня'}),mk({date:'2026-12-18',name:'старая'}),mk({date:'2026-12-18',name:'старая-готова'}),mk({date:'2026-12-20',name:'завтра'}),mk({date:'2026-12-19',name:'удалена'})])items[i.id]=i;
  Object.values(items).find(i=>i.name=='старая-готова').done=true;
  Object.values(items).find(i=>i.name=='удалена').del=true;
  assert.deepEqual(tasksForToday(items,'2026-12-19','').map(i=>i.name).sort(),['сегодня','старая'].sort());
  assert.equal(tasksForToday(items,'2026-12-19','p').length,0);
  assert.equal(tasksForDate(items,'2026-12-20','').length,1);
});
test('слияние: побеждает более свежая запись, локальная правка не теряется',()=>{
  const l=mk();const items={[l.id]:l},dirty=new Set([l.id]);
  assert.equal(mergeRemote(items,dirty,{...l,qty:9,ts:l.ts-1}),false);assert.equal(items[l.id].qty,2);assert.ok(dirty.has(l.id));
  assert.equal(mergeRemote(items,dirty,{...l,qty:9,ts:l.ts+5}),true);assert.equal(items[l.id].qty,9);assert.ok(!dirty.has(l.id));
  const n={...l,id:'новый',ts:7};assert.equal(mergeRemote(items,dirty,n),true);assert.ok(items['новый']);
});
test('даты и числа',()=>{assert.equal(addDays('2026-12-31',1),'2027-01-01');assert.equal(fmtQty(2.5),'2,5');assert.equal(fmtQty(3),'3')});
test('код кухни: 10 символов без похожих, нормализация',()=>{
  const c=makeCode();assert.match(c,/^[A-HJ-KM-NP-Z2-9]{10}$/);
  assert.equal(normCode(showCode(c).toLowerCase()),c);
});
test('текст для отправки группируется по цехам',()=>{
  const a=mk({name:'Лук',prio:2}),b=mk({name:'Соус',st:'p'});
  const t=buildText({[a.id]:a,[b.id]:b},'2026-12-19');
  assert.match(t,/ХОЛОДНЫЙ ЦЕХ[\s\S]*Лук[\s\S]*ПЛИТА[\s\S]*Соус/);
});
test('подсказки по названию и очистка старых удалённых',()=>{
  const a=mk({name:'Лук Фри',unit:'шт',qty:5});const items={[a.id]:a};
  assert.equal(buildHistory(items)['лук фри'].unit,'шт');
  a.del=true;a.ts=1;purgeOld(items,1e12);assert.equal(Object.keys(items).length,0);
});

test('новая заготовка: факт и комментарий пустые',()=>{const i=mk();assert.equal(i.fact,0);assert.equal(i.cnote,'');assert.equal(i.done,false)});

import {dropForeign,cleanRemote} from '../js/core.js';
test('цеховой аккаунт: чужие заготовки убираются с телефона',()=>{
  const a=mk({st:'hc'}),b=mk({st:'p'}),items={[a.id]:a,[b.id]:b},dirty=new Set([a.id,b.id]);
  assert.equal(dropForeign(items,dirty,'hc'),1);
  assert.deepEqual(Object.keys(items),[a.id]);assert.ok(!dirty.has(b.id)&&dirty.has(a.id));
});


test('повтор предыдущего плана сохраняет количество, единицу и приоритет, но сбрасывает выполнение',()=>{
  const i=mk({qty:2.75,unit:'л',prio:2,note:'к обеду'});i.done=true;
  const copy=mk({qty:i.qty,unit:i.unit,prio:i.prio,note:i.note,date:'2026-12-20'});
  assert.equal(copy.qty,2.75);assert.equal(copy.unit,'л');assert.equal(copy.prio,2);assert.equal(copy.note,'к обеду');assert.equal(copy.done,false);
});
test('частично выполненная задача хранит факт отдельно от плана',()=>{
  const i=mk({qty:5});i.fact=3;assert.equal(i.qty,5);assert.equal(i.fact,3);assert.equal(i.done,false);
});

test('sync: malformed records are rejected',()=>{
  assert.equal(cleanRemote({id:'x',st:'hc',name:'Лук',qty:1,date:'2026-02-31',ts:10}),null);
  assert.equal(cleanRemote({id:'x',st:'hc',name:'',qty:0,date:'2026-12-19',ts:10}),null);
});
test('sync: transfer tombstone contains no task details and remains mergeable',()=>{
  const local=mk({name:'секретная заготовка',qty:7});
  const items={[local.id]:local},dirty=new Set();
  const tomb=cleanRemote({id:local.id,st:'hc',del:true,ts:local.ts+10});
  assert.ok(tomb);assert.equal(tomb.name,'');assert.equal(tomb.qty,0);assert.equal(tomb.date,'');
  assert.equal(mergeRemote(items,dirty,tomb),true);assert.equal(items[local.id].del,true);
  assert.equal(items[local.id].name,'');
});

test('sync: full record at same revision restores a transfer tombstone when the item returns to this station',()=>{
  const local=mk({name:'вернувшаяся заготовка',qty:4});
  const items={[local.id]:local},dirty=new Set();
  const tomb=cleanRemote({id:local.id,st:'hc',del:true,ts:local.ts+10});
  assert.equal(mergeRemote(items,dirty,tomb),true);assert.equal(items[local.id].name,'');
  const restored=cleanRemote({...local,st:'hc',del:false,ts:tomb.ts});
  assert.equal(mergeRemote(items,dirty,restored),true);assert.equal(items[local.id].name,'вернувшаяся заготовка');
});

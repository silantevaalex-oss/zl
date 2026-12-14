const $=s=>document.querySelector(s);
const UNITS=['','кг','л','шт','порц'];
const SEED=(()=>{
  const c=[['Кур бульон',1],['Луковый суп',1],['Голландский',.3],['Мусс пармезан',.6],['Грибной соус',.6],['Биск',1],['Мусс грибной',1],['Джем',.5],['Томатный ббк',.3],['Соус бургер',.3],['Д/м',2],['Прованское масло',''],['Нуазетт',4],['Крем пончики',1],['Масса творог',1],['Пюре корнеплод',.5],['Паштет',1],['Улитки',1],['Начинка на блины',.5],['Лук мармелад',.2]];
  const m=[['Бавет стейк',1],['Фарш гов',2],['Фарш индейка',1],['Куриное филе',3],['Лосось',1.5],['Креветки',3],['Креветки панцирь',3],['Краб',1],['Тунец',2],['Бавет Тт',3],['Лосось Тт',3]];
  let id=0;const mk=(a,g)=>a.map(([n,min])=>({id:++id,name:n,unit:'',min,group:g}));
  return [...mk(c,'Кулинарные заготовки'),...mk(m,'Мясные заготовки')];
})();
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let cat=load('zl_cat',SEED), list=load('zl_list',[]), tab=1, cur=null, edit=null;
const nid=()=>Math.max(0,...cat.map(c=>c.id))+1;
const fmt=n=>String(+(+n).toFixed(2)).replace('.',',');
const num=s=>parseFloat(String(s).replace(',','.'));
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),1800)}
const openS=id=>$('#'+id).classList.add('on'), closeS=id=>$('#'+id).classList.remove('on');
window.closeS=closeS;
function today(){return new Date().toLocaleDateString('ru-RU')}

function render(){
  $('#t1').classList.toggle('on',tab==1);$('#t2').classList.toggle('on',tab==2);
  $('#sub').textContent='Заготовочный цех · '+today();
  const m=$('#main'),bar=$('#bar');
  if(tab==1){
    if(!list.length){m.innerHTML='<div class="empty">Список пуст.<br>Нажмите «Добавить заготовку».</div>'}
    else m.innerHTML='<div class="card">'+list.map((l,i)=>`<div class="row"><div class="n"><b>${esc(l.name)}</b></div><span class="q">${fmt(l.qty)} ${esc(l.unit)}</span><button class="x" data-del="${i}">×</button></div>`).join('')+'</div><button class="link" id="clr">Очистить список</button>';
    bar.innerHTML='<button class="btn sec2" id="add">＋</button><button class="btn" id="send" '+(list.length?'':'disabled')+'>Отправить в Telegram</button>';
    $('#add').onclick=openPick;$('#send').onclick=send;
    m.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.del,1);save('zl_list',list);render()});
    const c=$('#clr');if(c)c.onclick=()=>{if(confirm('Очистить список?')){list=[];save('zl_list',list);render()}};
  }else{
    m.innerHTML=['Кулинарные заготовки','Мясные заготовки'].map(g=>`<div class="sec">${g}<button class="plus" data-add="${g}">+</button></div><div class="card">${
      cat.filter(c=>c.group==g).map(c=>`<button class="pick" data-e="${c.id}"><div>${esc(c.name)}</div><span>${c.min!==''?'мин '+fmt(c.min)+' '+esc(c.unit):esc(c.unit)}</span></button>`).join('')||'<div class="empty">Пусто</div>'}</div>`).join('');
    bar.innerHTML='';
    m.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openItem(null,b.dataset.add));
    m.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>openItem(cat.find(c=>c.id==b.dataset.e)));
  }
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function fillUnits(sel,v){sel.innerHTML=UNITS.map(u=>`<option value="${u}">${u||'—'}</option>`).join('');sel.value=v||''}

function openPick(){$('#q').value='';drawPick();openS('pickS')}
function drawPick(){
  const q=$('#q').value.trim().toLowerCase();
  const f=cat.filter(c=>c.name.toLowerCase().includes(q));
  let h=f.map(c=>`<button class="pick" data-p="${c.id}"><div>${esc(c.name)}</div><span>${esc(c.group.split(' ')[0])}</span></button>`).join('');
  if(q&&!cat.some(c=>c.name.toLowerCase()==q))h+=`<button class="pick" data-new="1"><div>＋ Добавить «${esc($('#q').value.trim())}»</div></button>`;
  $('#pl').innerHTML=h||'<div class="empty">Ничего нет</div>';
  $('#pl').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{closeS('pickS');openQty(cat.find(c=>c.id==b.dataset.p))});
  const n=$('#pl').querySelector('[data-new]');if(n)n.onclick=()=>{closeS('pickS');openItem(null,'Кулинарные заготовки',$('#q').value.trim(),true)};
}
$('#q').oninput=drawPick;

function openQty(c){
  cur=c;$('#qn').textContent=c.name;
  $('#qm').textContent=c.min!==''?'Мин. остаток: '+fmt(c.min)+' '+c.unit:'';
  fillUnits($('#qu'),c.unit);$('#qv').value='';openS('qtyS');setTimeout(()=>$('#qv').focus(),250);
}
const step=d=>{const v=(num($('#qv').value)||0)+d;$('#qv').value=v>0?fmt(v):''};
$('#mi').onclick=()=>step(-.5);$('#pl2').onclick=()=>step(.5);
$('#qok').onclick=()=>{
  const q=num($('#qv').value);if(!(q>0)){toast('Введите количество');return}
  const u=$('#qu').value;
  const ex=list.find(l=>l.id==cur.id&&l.unit==u);
  if(ex)ex.qty+=q;else list.push({id:cur.id,name:cur.name,qty:q,unit:u});
  if(u!==cur.unit){cur.unit=u;save('zl_cat',cat)}
  save('zl_list',list);closeS('qtyS');tab=1;render();
};

function openItem(c,group,name='',thenQty=false){
  edit=c;$('#itT').textContent=c?'Заготовка':'Новая заготовка';
  $('#in').value=c?c.name:name;fillUnits($('#iu'),c?c.unit:'');
  $('#im').value=c&&c.min!==''?fmt(c.min):'';$('#ig').value=c?c.group:group;
  $('#idel').style.display=c?'':'none';openS('itemS');
  $('#iok').onclick=()=>{
    const n=$('#in').value.trim();if(!n){toast('Введите название');return}
    const o={name:n,unit:$('#iu').value,min:$('#im').value.trim()===''?'':num($('#im').value),group:$('#ig').value};
    let it=edit;if(it)Object.assign(it,o);else{it={id:nid(),...o};cat.push(it)}
    save('zl_cat',cat);closeS('itemS');
    if(thenQty)openQty(it);else render();
  };
}
$('#idel').onclick=()=>{if(edit&&confirm('Удалить «'+edit.name+'» из справочника?')){cat=cat.filter(c=>c!==edit);save('zl_cat',cat);closeS('itemS');render()}};

function text(){
  let t='ЗАГОТОВОЧНЫЙ ЦЕХ\nДата: '+today()+'\n';
  for(const g of ['Кулинарные заготовки','Мясные заготовки']){
    const ls=list.filter(l=>(cat.find(c=>c.id==l.id)||{group:'Кулинарные заготовки'}).group==g);
    if(ls.length)t+='\n'+g+':\n'+ls.map(l=>'• '+l.name+' — '+fmt(l.qty)+(l.unit?' '+l.unit:'')).join('\n')+'\n';
  }
  return t.trim();
}
function send(){
  const t=text();
  location.href='https://t.me/share/url?url=%20&text='+encodeURIComponent(t);
  try{navigator.clipboard.writeText(t)}catch{}
}
$('#t1').onclick=()=>{tab=1;render()};$('#t2').onclick=()=>{tab=2;render()};
render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

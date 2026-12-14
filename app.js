const $=s=>document.querySelector(s);
const UNITS=['','кг','л','шт','порц'];
const GROUPS=['Кулинарные заготовки','Мясные заготовки'];
const SEED=(()=>{
  const c=[['Кур бульон',1],['Луковый суп',1],['Голландский',.3],['Мусс пармезан',.6],['Грибной соус',.6],['Биск',1],['Мусс грибной',1],['Джем',.5],['Томатный ббк',.3],['Соус бургер',.3],['Д/м',2],['Прованское масло',''],['Нуазетт',4],['Крем пончики',1],['Масса творог',1],['Пюре корнеплод',.5],['Паштет',1],['Улитки',1],['Начинка на блины',.5],['Лук мармелад',.2]];
  const m=[['Бавет стейк',1],['Фарш гов',2],['Фарш индейка',1],['Куриное филе',3],['Лосось',1.5],['Креветки',3],['Креветки панцирь',3],['Краб',1],['Тунец',2],['Бавет Тт',3],['Лосось Тт',3]];
  let id=0;const mk=(a,g)=>a.map(([n,min])=>({id:++id,name:n,unit:'',min,group:g}));
  return [...mk(c,'Кулинарные заготовки'),...mk(m,'Мясные заготовки')];
})();
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let cat=load('zl_cat',SEED), list=load('zl_list',[]), sent=load('zl_sent',false), cur=null, edit=null, busy=false;
const nid=()=>Math.max(0,...cat.map(c=>c.id))+1;
const fmt=n=>String(+(+n).toFixed(2)).replace('.',',');
const num=s=>parseFloat(String(s).replace(',','.'));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(t,ms=2400){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),ms)}
const openS=id=>$('#'+id).classList.add('on'), closeS=id=>$('#'+id).classList.remove('on');
window.closeS=closeS;
function dateStr(){return new Date().toLocaleDateString('ru-RU')}
function timeStr(){return new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}
function longDate(){const s=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});return s.charAt(0).toUpperCase()+s.slice(1)}
const groupOf=l=>(cat.find(c=>c.id==l.id)||{group:GROUPS[0]}).group;
const changed=()=>{sent=false;save('zl_sent',false);save('zl_list',list)};

/* ---------- экраны ---------- */
function show(v){$('#home').classList.toggle('hidden',v!='home');$('#catalog').classList.toggle('hidden',v!='cat');$('#bar').classList.toggle('hidden',v!='home');window.scrollTo(0,0);if(v=='cat')renderCat()}
function render(){
  $('#today').textContent=longDate();
  $('#sCount').textContent=list.length;
  const s=$('#sSent');s.textContent=sent?'Да':'Нет';s.style.color=sent?'var(--good)':'';
  $('#list').innerHTML=list.length?list.map((l,i)=>`<div class="row"><div class="n">${esc(l.name)}<small>${esc(groupOf(l).split(' ')[0])}</small></div><span class="q">${fmt(l.qty)} ${esc(l.unit)}</span><button class="x" data-del="${i}" aria-label="Удалить">×</button></div>`).join(''):'<div class="empty">Список пуст.<br>Нажмите «Добавить заготовку».</div>';
  $('#list').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.del,1);changed();render()});
  $('#share').disabled=!list.length;
}
function renderCat(){
  $('#cat').innerHTML=GROUPS.map(g=>`<div class="csec">${g}<button class="plus" data-add="${g}" aria-label="Добавить">+</button></div><div class="panel">${
    cat.filter(c=>c.group==g).map(c=>`<button class="pick" data-e="${c.id}"><div>${esc(c.name)}</div><span>${c.min!==''?'мин '+fmt(c.min)+' '+esc(c.unit):esc(c.unit)}</span></button>`).join('')||'<div class="empty">Пусто</div>'}</div>`).join('');
  $('#cat').querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openItem(null,b.dataset.add));
  $('#cat').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>openItem(cat.find(c=>c.id==b.dataset.e)));
}
$('#toCat').onclick=()=>show('cat');$('#back').onclick=()=>{show('home');render()};

/* ---------- выбор и количество ---------- */
function fillUnits(sel,v){sel.innerHTML=UNITS.map(u=>`<option value="${u}">${u||'—'}</option>`).join('');sel.value=v||''}
$('#add').onclick=()=>{$('#q').value='';drawPick();openS('pickS')};
function drawPick(){
  const q=$('#q').value.trim().toLowerCase();
  let h=cat.filter(c=>c.name.toLowerCase().includes(q)).map(c=>`<button class="pick" data-p="${c.id}"><div>${esc(c.name)}</div><span>${esc(c.group.split(' ')[0])}</span></button>`).join('');
  if(q&&!cat.some(c=>c.name.toLowerCase()==q))h+=`<button class="pick" data-new="1"><div>+ Добавить «${esc($('#q').value.trim())}»</div></button>`;
  $('#pl').innerHTML=h||'<div class="empty">Ничего нет</div>';
  $('#pl').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{closeS('pickS');openQty(cat.find(c=>c.id==b.dataset.p))});
  const n=$('#pl').querySelector('[data-new]');if(n)n.onclick=()=>{closeS('pickS');openItem(null,GROUPS[0],$('#q').value.trim(),true)};
}
$('#q').oninput=drawPick;
function openQty(c){cur=c;$('#qn').textContent=c.name;$('#qm').textContent=c.min!==''?'Мин. остаток: '+fmt(c.min)+' '+c.unit:'';fillUnits($('#qu'),c.unit);$('#qv').value='';openS('qtyS');setTimeout(()=>$('#qv').focus(),250)}
const step=d=>{const v=(num($('#qv').value)||0)+d;$('#qv').value=v>0?fmt(v):''};
$('#mi').onclick=()=>step(-.5);$('#pl2').onclick=()=>step(.5);
$('#qok').onclick=()=>{
  const q=num($('#qv').value);if(!(q>0)){toast('Введите количество');return}
  const u=$('#qu').value, ex=list.find(l=>l.id==cur.id&&l.unit==u);
  if(ex)ex.qty+=q;else list.push({id:cur.id,name:cur.name,qty:q,unit:u});
  if(u!==cur.unit){cur.unit=u;save('zl_cat',cat)}
  changed();closeS('qtyS');show('home');render();
};

/* ---------- справочник: добавить / изменить ---------- */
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
    if(thenQty)openQty(it);else{renderCat();render()}
  };
}
$('#idel').onclick=()=>{if(edit&&confirm('Удалить «'+edit.name+'» из справочника?')){cat=cat.filter(c=>c!==edit);save('zl_cat',cat);closeS('itemS');renderCat()}};

/* ---------- файл чек-листа (.xlsx) ---------- */
const enc=new TextEncoder();
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0};
function zip(files){
  const parts=[],cd=[];let off=0;const d=new Date();
  const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1)),dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate());
  for(const [name,txt] of files){
    const nb=enc.encode(name),data=enc.encode(txt),crc=crc32(data);
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,dt,true);lh.setUint16(12,dd,true);
    lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);lh.setUint16(26,nb.length,true);lh.setUint16(28,0,true);
    parts.push(lh.buffer,nb,data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,dt,true);ch.setUint16(14,dd,true);
    ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,nb.length,true);ch.setUint32(42,off,true);
    cd.push(ch.buffer,nb);off+=30+nb.length+data.length;
  }
  const cs=cd.reduce((a,b)=>a+b.byteLength,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,e.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const X=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const COLS='ABCDEFGHIJK';
function buildXlsx(){
  const cells={};
  const put=(c,r,v,s=0)=>{if(v===''||v==null)v=null;cells[COLS[c]+r]={v,s,n:typeof v=='number'}};
  put(0,1,'ЧЕК-ЛИСТ КУХНИ — ЗАГОТОВОЧНЫЙ ЦЕХ',1);
  put(0,2,'Дата:',2);put(1,2,dateStr(),3);put(3,2,'Ответственный:',2);
  put(0,4,GROUPS[0],4);put(6,4,GROUPS[1],4);
  const H=['Наименование заготовки','Ед.','Мин. остаток','Факт. остаток','Нужно сделать'];
  H.forEach((h,i)=>{put(i,5,h,5);put(6+i,5,h,5)});
  const need={};list.forEach(l=>{need[l.id]=need[l.id]||{q:0,u:l.unit};need[l.id].q+=l.qty;need[l.id].u=l.unit||need[l.id].u});
  const fill=(g,c0)=>{let r=6;cat.filter(c=>c.group==g).forEach(c=>{
    const n=need[c.id];
    put(c0,r,c.name,3);put(c0+1,r,(n&&n.u)||c.unit,6);put(c0+2,r,c.min===''?null:c.min,7);put(c0+3,r,null,7);put(c0+4,r,n?n.q:null,8);r++});return r};
  const last=Math.max(fill(GROUPS[0],0),fill(GROUPS[1],6))-1;
  let rows='';
  for(let r=1;r<=last;r++){
    let cs='';
    for(let c=0;c<11;c++){const a=COLS[c]+r,x=cells[a];if(!x)continue;
      cs+=x.v==null?`<c r="${a}" s="${x.s}"/>`:x.n?`<c r="${a}" s="${x.s}"><v>${x.v}</v></c>`:`<c r="${a}" s="${x.s}" t="inlineStr"><is><t xml:space="preserve">${X(x.v)}</t></is></c>`}
    rows+=`<row r="${r}"${r==1?' ht="26" customHeight="1"':r==5?' ht="32" customHeight="1"':''}>${cs}</row>`;
  }
  const w=[26,7,13,13,15,3,26,7,13,13,15].map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${x}" customWidth="1"/>`).join('');
  const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols>${w}</cols><sheetData>${rows}</sheetData><mergeCells count="3"><mergeCell ref="A1:K1"/><mergeCell ref="A4:E4"/><mergeCell ref="G4:K4"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>`;
  const B='<border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom><diagonal/></border>';
  const ctr='<alignment horizontal="center" vertical="center" wrapText="1"/>';
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2EE"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3C4"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${B}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${ctr}</xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${ctr}</xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${ctr}</xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${ctr}</xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${ctr}</xf></cellXfs></styleSheet>`;
  const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const H0='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([
    ['[Content_Types].xml',H0+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels',H0+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',H0+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="Заготовочный цех" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',H0+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]]);
}

/* ---------- отправка в Telegram ---------- */
function tableText(){
  let t='ЗАГОТОВОЧНЫЙ ЦЕХ\nДата: '+dateStr()+'\n';
  for(const g of GROUPS){const ls=list.filter(l=>groupOf(l)==g);if(ls.length)t+='\n'+g+':\n'+ls.map(l=>'• '+l.name+' — '+fmt(l.qty)+(l.unit?' '+l.unit:'')).join('\n')+'\n'}
  return t.trim();
}
$('#share').onclick=async()=>{
  if(busy||!list.length)return;busy=true;
  const name='Чек-лист заготовочный цех '+dateStr().replace(/\./g,'-')+'.xlsx';
  try{
    const blob=buildXlsx(),file=new File([blob],name,{type:blob.type});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      await navigator.share({files:[file],text:tableText()});
      sent=true;save('zl_sent',true);
    }else{
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
      sent=true;save('zl_sent',true);toast('Файл сохранён. Отправьте его в Telegram.',4000);
      setTimeout(()=>{location.href='https://t.me/share/url?url=%20&text='+encodeURIComponent(tableText())},900);
    }
  }catch(e){if(!e||e.name!='AbortError')toast('Не удалось отправить: '+(e&&e.message||e),4500)}
  busy=false;render();
};

show('home');render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

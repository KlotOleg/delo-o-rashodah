const defaultCategories = ['Продукты','Кофе','Проезд','Кафе','Банковские комиссии','Сотовая связь','Непредвиденное','Бары','Спорт','Покупки','Здоровье','Поездки'];
const unknownPortrait = 42;
const petsPortrait = 43;
const portraitSheets = [
  {file:'portraits.webp',columns:3,start:0},
  {file:'portraits-extra.webp',columns:3,start:6},
  {file:'portraits-women.webp',columns:5,start:12},
  {file:'portraits-men.webp',columns:5,start:22},
  {file:'portraits-animals.webp',columns:5,rows:2,start:32},
  {file:'portrait-unknown.png',columns:1,rows:1,start:unknownPortrait},
  {file:'portrait-pets.png',columns:1,rows:1,start:petsPortrait}
];
const portraitAsset = file => file+'?v=portrait-sheets-2';
const portraitChoices = {
  any:[...Array.from({length:42},(_,i)=>i),petsPortrait],
  people:Array.from({length:32},(_,i)=>i),
  animals:[...Array.from({length:10},(_,i)=>i+32),petsPortrait],
  female:[0,3,5,7,11,...Array.from({length:10},(_,i)=>i+12)],
  male:[1,2,4,6,8,9,10,...Array.from({length:10},(_,i)=>i+22)]
};
const MAX_SUSPECTS = 3;
const suspectIds = value => Array.isArray(value) ? value : Number.isInteger(value) ? [value] : [];
const days = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const defaultAccounts = [
  {name:'Карта 1',art:0,opening:18500},
  {name:'Карта 2',art:1,opening:8500},
  {name:'Наличные',art:2,opening:3900},
  {name:'Счёт в банке',art:3,opening:27000}
];
const accountTypes=[
  {name:'Карта',art:0},
  {name:'Наличные',art:2},
  {name:'Банковский счёт',art:3},
  {name:'Электронный счёт',art:4},
  {name:'Другой счёт',art:8},
  {name:'Криптосчёт',art:12},
  {name:'Заначка',art:5}
];
const debtTypes={credit:'Кредит',borrowed:'Мне дали в долг',lent:'Я дал в долг'};
const accountArt=[
  'Карта','Карта с меткой','Банкнота','Банк','Кошелёк','Копилка',
  'Монеты','Сейф','Конверт','Подарок','Календарь','Портфель','Криптомонета'
];

const sample = [
  [0,0,0,2400,'Продукты на неделю'], [0,1,1,270,'Капучино'],
  [1,2,1,450,'Метро и такси'],[2,3,0,1250,'Обед в кафе'],
  [3,0,0,1800,'Магазин у дома'],[4,5,0,590,'Мобильная связь'],
  [5,3,1,1450,'Ужин в кафе'],[5,1,1,320,'Кофе с собой'],
  [6,2,2,640,'Такси до дома'],[6,1,2,280,'Капучино']
];
const nextSample = [[0,1,0,480,'Кофе и выпечка'],[1,3,1,920,'Обед'],[2,0,0,1450,'Продукты'],[3,2,1,310,'Проезд'],[4,3,0,1180,'Ужин'],[5,1,2,640,'Кофе с собой']];
function seed(list, week) {
  return list.map(([day, cat, account, amount, note]) => ({week, day, cat, account, amount, note}));
}
const initial = {week:0, start:0, number:1, version:null, links:[{a:1,b:2,note:'Кофе по дороге на работу'}], history:[], archive:[], entries:seed(sample,0), transfers:[], income:[], last:0, demoAdded:false};
const date = (week, day) => new Date(Date.UTC(2026,11,7 + week*7 + day));
const DAY_MS = 86400000;
const dateKey = (week,day) => date(week,day).toISOString().slice(0,10);
function calendarPosition(key) {
  const offset=(Date.parse(key)-date(0,0).getTime())/DAY_MS;
  const week=Math.floor(offset/7);
  return {week,day:offset-week*7};
}
const localClock = new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
function currentDateTime() {
  const parts=Object.fromEntries(localClock.formatToParts(new Date()).map(({type,value})=>[type,value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute};
}
const byNewest = (a,b) => b.week-a.week || b.day-a.day || (b.time ?? '').localeCompare(a.time ?? '') || (b.order ?? 0)-(a.order ?? 0);
const dateLabel = (week, day) => new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}).format(date(week,day));
const weekLabel = week => dateLabel(week,0) + ' — ' + dateLabel(week,6);
const caseDate = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const caseTitle = (number,start) => 'Дело № '+number+' с '+caseDate.format(date(start,0));

let state;
try { state=profileStore.read(); } catch { state=null; }
state ??= window.NativeFiles ? blankProfile() : structuredClone(initial);
const $ = selector => document.querySelector(selector);
const money = value => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value) + ' ₽';
const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const categories = [
  ...defaultCategories.map((name,i)=>state.suspectOverrides?.[i]?.name ?? name),
  ...(state.customSuspects ?? []).map(suspect=>suspect.name)
];
const categoryVisible = i => !(state.deletedSuspects ?? []).includes(i);
const categoryIndices = () => categories.map((_,i)=>i).filter(categoryVisible);
const eligibleSuspects = value => suspectIds(value).filter(i=>i!==state.unknownSuspect && categoryVisible(i));
const selectableSuspects = () => categoryIndices().filter(i=>i!==state.unknownSuspect);
const categoryLabel = i => escape(categories[i]);
const accounts = [
  ...defaultAccounts.map((account,i)=>({...account,opening:state.emptyProfile?0:account.opening,...state.accountOverrides?.[i]})),
  ...(state.customAccounts ?? [])
];
const accountVisible = i => !(state.hiddenAccounts ?? []).includes(i);
const accountIndices = () => accounts.map((_,i)=>i).filter(accountVisible);
const accountLabel = i => escape(accounts[i].name);
const accountTone = art => art%4;
let savedXP, lastRecord, rewardText='';
const save = () => {
  career.tick();
  profileStore.write(state);
  syncReminderDigest();
  const g=state.career;
  if(savedXP!==undefined&&g.log[0]!==lastRecord){
    const changes=g.log.slice(0,lastRecord?g.log.indexOf(lastRecord):g.log.length);
    const delta=g.xp-savedXP;
    const message=changes.find(e=>e.remark)?.remark||changes.find(e=>e.label.startsWith('Медаль'))?.label;
    rewardText=(delta?' · '+(delta>0?'+':'')+delta+' XP':'')+(message?'\n'+message:'');
    // A commit can supply its own notification before this fallback runs.
    queueMicrotask(()=>{if(rewardText)flash('Досье обновлено');});
  }
  savedXP=g.xp;
  lastRecord=g.log[0];
};
const rows = (week = state.week) => state.entries.filter(entry => entry.week === week);
const sum = list => list.reduce((total, entry) => total + entry.amount,0);
const ranks = list => categories.map((name,i) => ({name,i,total:sum(list.filter(entry => entry.cat===i))})).filter(item => item.total>0).sort((a,b) => b.total-a.total);
const debtDirection = (debt, action) => ((debt.type==='lent') !== (action==='open')) ? 1 : -1;
const debtBalance = index => Math.round((state.debtMoves ?? []).reduce((value,move)=>
  move.debt===index ? value+(move.action==='open'?move.amount:-move.amount) : value,0)*100)/100;
const debtCash = index => (state.debtMoves ?? []).reduce((value,move)=>
  move.account===index ? value+debtDirection(state.debts[move.debt],move.action)*move.amount : value,0);
const balances = () => accounts.map(({opening},i) => opening + debtCash(i) + sum((state.accountAdjustments ?? []).filter(entry=>entry.account===i)) + sum((state.income ?? []).filter(entry=>entry.account===i)) - sum(state.entries.filter(entry => entry.account===i)) + state.transfers.reduce((total,t) => total + (t.to===i?t.amount:0) - (t.from===i?t.amount:0),0));

let showAll = false, editing = false, first = null, accountFilter = -1, budgetBucket = -1, budgetAnchor = null, budgetPeriod = 'week', historyInPeriod = false, caseWeek = null, caseDay = -1, toastTimer, calculatedAmount = null;
const modal = $('#dialog');
const portraitLoaded = [];
portraitSheets.forEach(({file},i) => {
  const img = new Image();
  img.onload = () => {
    portraitLoaded[i] = true;
    document.querySelectorAll('[data-sheet="'+i+'"]').forEach(node=>node.classList.add('loaded'));
  };
  img.src = portraitAsset(file);
});
function flash(text) {
  const duration=rewardText.includes('\n')?5000:2500;
  $('#toast').textContent = text+rewardText;rewardText='';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; },duration);
}
function panel(title, body) {
  return '<section class="panel"><div class="section-head"><h2>' + title + '</h2></div><div class="panel-body">' + body + '</div></section>';
}
function button(label, action, style='outline') {
  return '<button class="'+style+'" data-action="'+action+'">'+label+'</button>';
}
function metric(label,value) {
  return '<div class="metric"><small>'+label+'</small><strong>'+money(value)+'</strong></div>';
}
function transaction(entry) {
  return '<div class="row clue"><div><strong>'+escape(entry.note || categories[entry.cat])+'</strong><small>'+accountLabel(entry.account)+' · '+dateLabel(entry.week,entry.day)+(entry.time?' · '+escape(entry.time):'')+'</small></div><span class="amount">'+money(entry.amount)+'</span></div>';
}
function portraitSlot(i) {
  if(i===state.unknownSuspect)return unknownPortrait;
  return i < defaultCategories.length
    ? state.suspectOverrides?.[i]?.portrait ?? i
    : state.customSuspects[i-defaultCategories.length].portrait;
}
function portrait(i) {
  return portraitImage(portraitSlot(i),categories[i].slice(0,1).toLocaleUpperCase('ru'));
}
function portraitImage(slot,fallback='') {
  const group = portraitSheets.findLastIndex(sheet=>slot>=sheet.start);
  const {file,columns,start} = portraitSheets[group];
  const n = slot-start;
  const rows=portraitSheets[group].rows ?? 2;
  return '<div aria-hidden="true" data-sheet="'+group+'" class="portrait '+(portraitLoaded[group]?'loaded':'')+'" style="--pos:'+(columns===1?0:(n%columns)*100/(columns-1))+'% '+(n>=columns?100:0)+'%;--size:'+(columns*100)+'% '+(rows*100)+'%;--portraits:url('+portraitAsset(file)+')">'+escape(fallback)+'</div>';
}
function suspectCards(visible,totals,marked,active=true,leaders=[],weeksBySuspect=null) {
  return visible.map(i => '<button data-category="'+i+'" class="portrait-card '+(marked.includes(i)?'suspect ':'')+(active && first===i?'selected ':'')+(leaders.includes(i)?'case-leader':'')+'" style="--tilt:'+[-2,1.8,-1.3,1.8,-2,2][i%6]+'deg" data-action="'+(active?'portrait':'archive-portrait')+':'+i+'"><span class="portrait-frame">'+portrait(i)+((active || weeksBySuspect) && marked.includes(i)?'<span class="suspect-handwriting"><span class="suspect-handwriting-title">'+(portraitChoices.female.includes(portraitSlot(i))?'Подозреваемая':'Подозреваемый')+'</span>'+(weeksBySuspect?'<span class="suspect-weeks">Недели: '+weeksBySuspect[i].join(', ')+'</span>':'')+'</span>':'')+'</span>'+(leaders.includes(i)?'<span aria-hidden="true" class="case-cross"></span>':'')+'<span class="nameplate"><strong>'+categoryLabel(i)+'</strong><small>'+money(totals.find(item=>item.i===i)?.total || 0)+'</small>'+(leaders.includes(i)?'<small class="leader-label">'+(portraitChoices.female.includes(portraitSlot(i))?'Виновная':'Виновный')+' за всё дело</small>':'')+'</span></button>').join('');
}
function board() {
  const sorting = state.boardSort?.enabled;
  const allCase = sorting && state.boardSort?.period === 'case';
  const totals = ranks(allCase ? state.entries.filter(e=>e.week>=state.start && e.week<=state.week) : rows());
  const marked = eligibleSuspects(state.version?.cats ?? state.version?.cat);
  let order = categoryIndices();
  const manual = !!state.boardSort?.manual && !sorting;
  if(manual && Array.isArray(state.boardOrder)) {
    const saved=[...new Set(state.boardOrder.filter(i=>Number.isInteger(i) && i>=0 && i<categories.length && categoryVisible(i)))];
    order=[...saved,...order.filter(i=>!saved.includes(i))];
  }
  if(sorting) {
    const amounts = new Map(totals.map(item=>[item.i,item.total]));
    order.sort((a,b)=>(amounts.get(b) ?? 0)-(amounts.get(a) ?? 0) || a-b);
  }
  const visible = order.filter((i,pos)=>showAll || manual || pos<6 || i>=defaultCategories.length || marked.includes(i));
  const cards = suspectCards(visible,totals,marked);
  return '<section class="board"><div class="section-head"><h2>Доска подозреваемых</h2><div class="actions board-actions">'+button('+ Подозреваемый','new-suspect','outline')+button(editing?'Готово':'Редактировать связи','edit','quiet')+'</div></div>'+(sorting?'<p class="board-note">Расходы '+(allCase?'за всё дело':'за текущую неделю')+' · от большей суммы к меньшей</p>':manual?'<p class="board-note">Перетащите портрет на место другого, чтобы изменить порядок.</p>':'')+'<div class="wall current-wall'+(manual && !editing?' manual-order':'')+'">'+cards+'</div><div class="board-note row"><span>'+(editing?(first===null?'Выберите два портрета или нажмите на нитку':'Выберите второй портрет'):(marked.length?'Под подозрением · '+marked.map(categoryLabel).join(', '):'Неделя '+(state.week-state.start+1)+' в деле'))+'</span>'+(manual?'':button(showAll?'Свернуть':'Все категории','expand','quiet'))+'</div></section>';
}
function drawThreads(wall = $('.wall')) {
  if(!(wall instanceof Element)) wall=$('.wall');
  if (!wall) return;
  wall.querySelector('.threads')?.remove();
  const bounds = wall.getBoundingClientRect();
  const pins = [];
  wall.querySelectorAll('.portrait-card').forEach(card => {
    const rect = card.getBoundingClientRect();
    pins[card.dataset.category] = [rect.left+rect.width/2-bounds.left,rect.top+2-bounds.top];
  });
  const archived = activeArchive();
  const links = archived ? archived.links : state.links;
  const canvas = document.createElement('div');
  canvas.innerHTML = '<svg class="threads" aria-label="Связи на доске" viewBox="0 0 '+bounds.width+' '+bounds.height+'">'+links.map(({a,b},i) => {
    if (!pins[a] || !pins[b]) return '';
    const path = 'M '+pins[a].join(' ')+' L '+pins[b].join(' ');
    return '<path class="thread" fill="none" d="'+path+'"/>'+(!archived && editing?'<path class="thread-hit" d="'+path+'" data-action="thread:'+i+'" tabindex="0" role="button" aria-label="Изменить связь: '+categoryLabel(a)+' и '+categoryLabel(b)+'"/>':'');
  }).join('')+'</svg>';
  wall.prepend(canvas.firstChild);
}
let portraitDrag=null, suppressPortraitClick=false;
document.addEventListener('pointerdown',event=>{
  const card=event.target.closest('.wall.manual-order .portrait-card');
  if(!card || event.button!==0 || !event.isPrimary)return;
  portraitDrag={card,id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  card.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove',event=>{
  const drag=portraitDrag;
  if(!drag || drag.id!==event.pointerId)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!drag.moved && Math.hypot(dx,dy)<8)return;
  drag.moved=true;
  drag.card.classList.add('dragging');
  drag.card.style.transform='translate('+dx+'px,'+dy+'px)';
  event.preventDefault();
});
function finishPortraitDrag(event,cancelled=false) {
  const drag=portraitDrag;
  if(!drag || drag.id!==event.pointerId)return;
  portraitDrag=null;
  if(!drag.moved)return;
  suppressPortraitClick=true;
  setTimeout(()=>{suppressPortraitClick=false;},400);
  drag.card.style.pointerEvents='none';
  const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('.wall.manual-order .portrait-card');
  drag.card.style.pointerEvents='';
  drag.card.style.transform='';
  drag.card.classList.remove('dragging');
  if(!cancelled && target && target!==drag.card && target.parentElement===drag.card.parentElement) {
    const order=[...drag.card.parentElement.querySelectorAll('.portrait-card')].map(card=>Number(card.dataset.category));
    const from=order.indexOf(Number(drag.card.dataset.category));
    const to=order.indexOf(Number(target.dataset.category));
    order.splice(to,0,order.splice(from,1)[0]);
    state.boardOrder=order;
    save();render();
  }
}
document.addEventListener('pointerup',event=>finishPortraitDrag(event));
document.addEventListener('pointercancel',event=>finishPortraitDrag(event,true));
document.addEventListener('click',event=>{
  if(suppressPortraitClick){event.preventDefault();event.stopImmediatePropagation();suppressPortraitClick=false;}
},true);
const caseSections={
  detective:'Досье детектива',
  totals:'Сводка по делу',
  board:'Доска подозреваемых',
  recent:'Свежие улики',
  links:'Связи',
  daily:'Расходы по дням',
  ranking:'Кто потратил больше',
  report:'Доклад капитану'
};
function casePage() {
  const list=rows();
  const recent=list.slice().reverse().sort(byNewest).slice(0,5);
  const intro='<div class="intro case-intro"><div><div class="eyebrow">'+caseTitle(state.number,state.start)+'</div><h1>Дело о расходах</h1><p class="muted">'+weekLabel(state.week)+'</p></div>'+
    '<div class="actions">'+button('⇅ Порядок разделов','case-order','quiet')+button('+ Добавить улику','add','primary')+'</div></div>';
  const sections={
    detective:career.card(),
    totals:'<div class="totals">'+metric('Расходы за неделю',sum(list))+metric('Расходы за всё дело',sum(state.entries.filter(e=>e.week>=state.start && e.week<=state.week)))+metric('На всех счетах',balances().reduce((a,b)=>a+b,0))+'</div>',
    board:board(),
    recent:panel(caseSections.recent,recent.map(transaction).join('') || '<p class="muted">Улик пока нет.</p>'),
    links:state.links.length?panel(caseSections.links,state.links.map(({a,b,note},i)=>
      '<div class="row clue"><div><strong>'+categoryLabel(a)+' ↔ '+categoryLabel(b)+'</strong>'+(note?'<small>'+escape(note)+'</small>':'')+'</div>'+button('Изменить','thread:'+i,'quiet')+'</div>').join('')):'',
    ...caseAnalyticsPanels(state.start,state.week,state.entries),
    report:'<div>'+button('Доклад капитану','active-case-report','primary')+'</div>'
  };
  const order=sectionOrder(caseSections,state.caseOrder).filter(key=>sections[key]);
  return intro+sectionLayout(sections,order,['detective','totals','board','report']);
}
function options(values, selected) {
  return values.map((value,i)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+escape(value)+'</option>').join('');
}
function categoryOptions(selected) {
  return categoryIndices().map(i=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+categoryLabel(i)+'</option>').join('');
}
function chartColumns(columns,selected,action,grouped=false) {
  const max=Math.max(1,...columns.flatMap(column=>[column.expense,column.income ?? 0]));
  const legend=grouped?'<div class="chart-legend"><span>Расходы</span><span>Доходы</span></div>':'';
  return legend+'<div class="chart'+(grouped?' grouped-chart':'')+'">'+columns.map((column,i)=>{
    const label=grouped?column.label+' · Расходы '+money(column.expense)+' · Доходы '+money(column.income):column.label+' '+money(column.expense);
    const bars='<i class="expense-bar" style="--height:'+(column.expense/max*100)+'%"></i>'+(grouped?'<i class="income-bar" style="--height:'+(column.income/max*100)+'%"></i>':'');
    return '<button class="bar" data-action="'+action+':'+i+'" aria-pressed="'+(selected===i)+'" aria-label="'+label+'" title="'+label+'">'+(grouped?'<span class="bar-pair">'+bars+'</span>':bars)+'<span>'+column.label+'</span></button>';
  }).join('')+'</div>';
}
function dayChart(expenses,selected,action) {
  return chartColumns(days.map((label,day)=>({label,expense:sum(expenses.filter(entry=>entry.day===day))})),selected,action);
}
function caseAnalyticsPanels(start,end,entries) {
  const week = caseWeek!==null && caseWeek>=start && caseWeek<=end ? caseWeek : end;
  const weekly = entries.filter(entry=>entry.week===week);
  const daily = caseDay<0 ? weekly : weekly.filter(entry=>entry.day===caseDay);
  const picker = '<select id="case-week" aria-label="Неделя дела">'+Array.from({length:end-start+1},(_,i)=>'<option value="'+(start+i)+'"'+(start+i===week?' selected':'')+'>'+weekLabel(start+i)+'</option>').join('')+'</select>';
  const breakdown = rankList(ranks(daily))+(caseDay<0?'':'<div class="day-transactions">'+daily.map(transaction).join('')+'</div>');
  return {
    daily:panel(caseSections.daily,picker+dayChart(weekly,caseDay,'case-day')),
    ranking:panel(caseDay<0?caseSections.ranking:'Расходы · '+dateLabel(week,caseDay),breakdown)
  };
}
function caseAnalytics(start,end,entries) {
  const {daily,ranking}=caseAnalyticsPanels(start,end,entries);
  return '<div class="split spaced" id="case-analytics">'+daily+ranking+'</div>';
}
const periodNames={day:'День',week:'Неделя',month:'Месяц',quarter:'Три месяца',year:'Год'};
const monthName=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
const shortMonth=new Intl.DateTimeFormat('ru-RU',{month:'short',timeZone:'UTC'});
const offsetFor=(year,month)=> (Date.UTC(year,month,1)-date(0,0).getTime())/DAY_MS;
const entryOffset=entry=>entry.week*7+entry.day;
const entryHour=entry=>/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time??'')?Number(entry.time.slice(0,2)):null;
function budgetRange(anchor,type) {
  const anchorDate=date(0,anchor);
  const year=anchorDate.getUTCFullYear(),month=anchorDate.getUTCMonth();
  if(type==='day'){
    const day={start:anchor,end:anchor+1,label:caseDate.format(anchorDate)};
    const columns=Array.from({length:24},(_,hour)=>({...day,hour,label:String(hour).padStart(2,'0')+':00'}));
    columns.push({...day,hour:null,label:'Без времени'});
    return {...day,columns};
  }
  if(type==='week'){
    const start=Math.floor(anchor/7)*7;
    return {start,end:start+7,label:weekLabel(start/7)+' '+date(0,start+6).getUTCFullYear(),
      columns:days.map((label,i)=>({label,start:start+i,end:start+i+1}))};
  }
  const first=type==='quarter'?Math.floor(month/3)*3:type==='year'?0:month;
  const count=type==='year'?12:type==='quarter'?3:1;
  const start=offsetFor(year,first),end=offsetFor(year,first+count);
  const label=type==='year'?String(year):type==='quarter'?shortMonth.format(date(0,start))+' — '+monthName.format(date(0,end-1)):monthName.format(date(0,start));
  const columns=type==='month'?Array.from({length:Math.ceil((end-start)/7)},(_,i)=>{
    const low=start+i*7,high=Math.min(low+7,end);
    return {label:low-start+1===high-start?String(high-start):(low-start+1)+'–'+(high-start),start:low,end:high};
  }):Array.from({length:count},(_,i)=>{
    const low=offsetFor(year,first+i);
    return {label:shortMonth.format(date(0,low)),start:low,end:offsetFor(year,first+i+1)};
  });
  return {start,end,label,columns};
}
const within=(entry,range)=>entryOffset(entry)>=range.start && entryOffset(entry)<range.end && (range.hour===undefined || entryHour(entry)===range.hour);
function accountIcon(art) {
  return '<span class="account-icon account-art-'+art+'" aria-hidden="true"><i></i></span>';
}
function accountBadge(index) {
  return '<span class="account-badge">'+accountIcon(accounts[index].art)+accountLabel(index)+'</span>';
}
function accountChoices(name,label,selected,choices=accounts,totals=choices===accounts?balances():null) {
  if(choices===accounts && !accountVisible(selected)) {
    const available=accountIndices();
    selected=(name==='to'?available[1]:available[0]) ?? available[0];
  }
  const tiles=choices.map(({name:title,art},i)=>choices===accounts && !accountVisible(i)?'':'<label class="account-choice account-tone-'+accountTone(art)+'"><input type="radio" name="'+name+'" value="'+i+'"'+(i===selected?' checked':'')+'><span class="account-choice-face">'+accountIcon(art)+'<span>'+escape(title)+'</span>'+(totals?'<strong class="account-choice-balance">'+money(totals[i])+'</strong>':'')+'</span></label>').join('');
  return '<fieldset class="account-picker"><legend>'+label+'</legend><div class="account-choices">'+tiles+'</div></fieldset>';
}
function accountCards(totals) {
  const cards=accounts.map(({art},i)=>!accountVisible(i)?'':'<div class="account-tile"><button type="button" class="account-card account-tone-'+accountTone(art)+'" aria-pressed="'+(accountFilter===i)+'" data-action="account:'+i+'">'+accountIcon(art)+'<span>'+accountLabel(i)+'</span><strong>'+money(totals[i])+'</strong></button><button type="button" class="account-edit" data-action="edit-account:'+i+'" aria-label="Редактировать счёт '+accountLabel(i)+'">Изменить</button><button type="button" class="quiet account-report" data-action="export-account:'+i+'" aria-label="Доклад по счёту '+accountLabel(i)+'">Доклад</button></div>').join('');
  return '<div class="row account-tools"><button class="quiet account-reset" type="button" aria-pressed="'+(accountFilter<0)+'" data-action="account:-1">Все счета</button>'+button('+ Новый счёт','add-account','outline')+'</div><div class="account-cards">'+cards+'</div>'+button('Доклад по всем счетам','export-budget','outline','budget-report-button');
}
function operationRow(entry,title,details,value,action,style='') {
  const when=caseDate.format(date(entry.week,entry.day))+' · '+(entry.time?escape(entry.time):'Время не указано');
  const recurringExpense=entry.recurringPayment===true;
  const expenseAction=action.startsWith('edit-expense:');
  const controls=expenseAction?recurring.operationControl(entry,Number(action.split(':')[1])):'';
  const marker=recurringExpense?'<small class="recurring-marker">↻ Регулярный платёж</small>':'';
  return '<div class="row operation'+(recurringExpense?' recurring-operation':'')+'"><div><strong>'+title+'</strong><small>'+details+'</small><small>'+when+'</small>'+marker+'</div><div class="operation-actions"><strong class="amount '+style+'">'+value+'</strong>'+(action?'<div class="operation-edit-actions">'+button('Редактировать',action,'quiet')+controls+'</div>':'')+'</div></div>';
}
const budgetSections={
  investigation:'Выводы детектива',
  recurring:'Подписки и регулярные платежи',
  totals:'Сводка по счетам',
  accounts:'Счета',
  chart:'Доходы и расходы',
  debts:'Кредиты и долги',
  operations:'Все операции',
  categories:'Расходы по категориям'
};
function sectionOrder(sections,saved) {
  const keys=Object.keys(sections);
  const known=Array.isArray(saved)?saved.filter(key=>keys.includes(key)):[];
  return [...new Set([...known,...keys])];
}
function editSectionOrder(sections,property,title='Порядок разделов') {
  editOrder({
    title,labels:sections,order:sectionOrder(sections,state[property]),
    defaults:Object.keys(sections),
    apply:order=>{
      state[property]=order;
      commit(title+' сохранён');
    }
  });
}
function editOrder({title,labels,order,defaults,apply}) {
  open(title,`
    <form class="form order-editor">
      <p class="muted">Перетащи строку за ручку слева или нажми на стрелки.</p>
      <ol aria-label="${title}">${order.map(key=>`
        <li data-section="${key}">
          <span class="order-grip" aria-hidden="true">⠿</span>
          <strong>${escape(labels[key])}</strong>
          <button type="button" class="outline" data-step="-1" aria-label="${escape(labels[key])} выше">↑</button>
          <button type="button" class="outline" data-step="1" aria-label="${escape(labels[key])} ниже">↓</button>
        </li>`).join('')}</ol>
      <div class="actions">
        ${defaults?'<button type="button" class="quiet" data-reset>По умолчанию</button>':'<button type="button" class="quiet" data-action="dismiss">Отмена</button>'}
        <button type="submit" class="primary">Сохранить</button>
      </div>
    </form>`,()=>apply(Array.from(list.children,row=>row.dataset.section)));
  const list=$('.order-editor ol');
  function updateArrows() {
    for(const row of list.children) {
      row.querySelector('[data-step="-1"]').disabled=!row.previousElementSibling;
      row.querySelector('[data-step="1"]').disabled=!row.nextElementSibling;
    }
  }
  updateArrows();
  if(defaults)$('.order-editor [data-reset]').onclick=()=>{
    if(drag)return;
    for(const key of defaults)list.append(list.querySelector('[data-section="'+key+'"]'));
    updateArrows();
  };
  list.onclick=event=>{
    const arrow=event.target.closest('[data-step]');
    if(!arrow || drag)return;
    const row=arrow.closest('li');
    if(arrow.dataset.step==='-1')row.previousElementSibling.before(row);
    else row.nextElementSibling.after(row);
    updateArrows();
    (arrow.disabled?row.querySelector('button:enabled'):arrow).focus();
  };
  let drag=null;
  list.onpointerdown=event=>{
    if(!event.target.closest('.order-grip') || event.button!==0 || !event.isPrimary || drag)return;
    const row=event.target.closest('li');
    drag={id:event.pointerId,row,next:row.nextElementSibling,offset:event.clientY-row.getBoundingClientRect().top};
    list.setPointerCapture(event.pointerId);
    row.classList.add('moving');
  };
  function moveRow() {
    const {row,offset,y}=drag;
    row.style.transform='';
    const bounds=list.getBoundingClientRect();
    const firstTop=bounds.top-list.scrollTop;
    const lastTop=firstTop+list.scrollHeight-row.offsetHeight;
    const top=Math.max(firstTop,Math.min(lastTop,y-offset));
    const center=top+row.offsetHeight/2;
    const next=Array.from(list.children).find(other=>{
      if(other===row)return false;
      const rect=other.getBoundingClientRect();
      return center<rect.top+rect.height/2;
    }) ?? null;
    if(next!==row.nextElementSibling)list.insertBefore(row,next);
    row.style.transform='translateY('+(top-row.getBoundingClientRect().top)+'px)';
  }
  // Keep long collections reachable while a finger holds the drag handle.
  function scrollWhileDragging() {
    const bounds=list.getBoundingClientRect();
    const step=drag.y<bounds.top+28?-7:drag.y>bounds.bottom-28?7:0;
    const before=list.scrollTop;
    list.scrollTop+=step;
    drag.frame=null;
    if(list.scrollTop!==before){
      moveRow();
      drag.frame=requestAnimationFrame(scrollWhileDragging);
    }
  }
  list.onpointermove=event=>{
    if(drag?.id!==event.pointerId)return;
    drag.y=event.clientY;
    moveRow();
    if(!drag.frame)drag.frame=requestAnimationFrame(scrollWhileDragging);
  };
  list.onpointerup=list.onpointercancel=list.onlostpointercapture=event=>{
    if(drag?.id!==event.pointerId)return;
    cancelAnimationFrame(drag.frame);
    if(event.type!=='pointerup')list.insertBefore(drag.row,drag.next);
    drag.row.classList.remove('moving');
    drag.row.style.transform='';
    drag=null;
    updateArrows();
  };
}
function budgetPage() {
  const earned=state.income ?? [];
  const adjustments=state.accountAdjustments ?? [];
  const debtMoves=state.debtMoves ?? [];
  const all=[...state.entries,...earned,...state.transfers,...adjustments,...debtMoves];
  const range=budgetRange(budgetAnchor ?? state.week*7,budgetPeriod);
  const ranges=budgetPeriod==='day'?[]:[...new Map([...Array.from({length:Math.max(0,state.week+1)},(_,i)=>i*7),...all.map(entryOffset),range.start].map(anchor=>{
    const period=budgetRange(anchor,budgetPeriod);
    return [period.start,period];
  })).values()].sort((a,b)=>a.start-b.start);
  const bucket=range.columns[budgetBucket];
  const historyRange=bucket ?? (historyInPeriod?range:null);
  const matchesAccount=entry=>accountFilter<0 || entry.account===accountFilter;
  const visible=state.entries.filter(entry=>matchesAccount(entry) && within(entry,range));
  const income=earned.filter(entry=>matchesAccount(entry) && within(entry,range));
  const columns=range.columns.filter(column=>column.hour!==null || [...visible,...income].some(entry=>within(entry,column)));
  const chart=chartColumns(columns.map(column=>({
    label:column.label,expense:sum(visible.filter(entry=>within(entry,column))),income:sum(income.filter(entry=>within(entry,column)))
  })),budgetBucket,'budget-bucket',true);
  const budgetChart=budgetPeriod==='day'?'<div class="hourly-chart" role="region" aria-label="График по часам" tabindex="0">'+chart+'</div>':chart;
  const totals=balances();
  const matchesHistory=entry=>!historyRange || within(entry,historyRange);
  const operations=[
    ...state.entries.flatMap((entry,i)=>matchesAccount(entry) && matchesHistory(entry) && !entry.transferFee ?
      [{...entry,html:operationRow(entry,escape(entry.note || categories[entry.cat]),'Расход · '+accountBadge(entry.account),'−'+money(entry.amount),'edit-expense:'+i)}]:[]),
    ...earned.flatMap((entry,i)=>matchesAccount(entry) && matchesHistory(entry) ?
      [{...entry,html:operationRow(entry,escape(entry.note || 'Доход'),'Доход · '+accountBadge(entry.account),'+'+money(entry.amount),'edit-income:'+i,'income-amount')}]:[]),
    ...debtMoves.flatMap((entry,i)=>{
      if(!matchesAccount(entry) || !matchesHistory(entry))return [];
      const debt=state.debts[entry.debt];
      const details=entry.account===null?'Без движения по счетам':accountBadge(entry.account);
      const sign=entry.account===null?'':debtDirection(debt,entry.action)>0?'+':'−';
      const action=entry.action==='open'?(debt.type==='lent'?'Выдано в долг':debt.type==='credit'?'Получен кредит':'Получено в долг'):(debt.type==='lent'?'Вернули долг':'Погашение');
      return [{...entry,html:operationRow(entry,action+' · '+escape(debt.name),details,sign+money(entry.amount),'edit-debt-move:'+i)}];
    }),
    ...adjustments.flatMap(entry=>matchesAccount(entry) && matchesHistory(entry)?
      [{...entry,html:operationRow(entry,'Корректировка остатка',accountBadge(entry.account),(entry.amount<0?'−':'+')+money(Math.abs(entry.amount)),'')}]:[]),
    ...state.transfers.flatMap((entry,i)=>{
      if((accountFilter>=0 && entry.from!==accountFilter && entry.to!==accountFilter) || !matchesHistory(entry))return [];
      const details=accountBadge(entry.from)+' → '+accountBadge(entry.to)+(entry.fee?' · Комиссия '+money(entry.fee):'');
      return [{...entry,html:operationRow(entry,'Перевод',details,money(entry.amount),'edit-transfer:'+i)}];
    })
  ].sort(byNewest);
  const history=operations.map(operation=>operation.html).join('') || '<p class="muted">Операций нет.</p>';
  const historyTitle=bucket?.hour!==undefined?'Операции · '+bucket.label:bucket?'Операции · '+(bucket.end-bucket.start===1?caseDate.format(date(0,bucket.start)):caseDate.format(date(0,bucket.start))+' — '+caseDate.format(date(0,bucket.end-1))):historyInPeriod?'Операции за период':'Все операции';
  const scopes=historyRange?button('Показать все операции','all-operations','quiet'):button('Операции за выбранный период','period-operations','quiet');
  const filters='<div class="budget-filters"><select id="budget-period" aria-label="Длительность периода">'+Object.entries(periodNames).map(([key,label])=>'<option value="'+key+'"'+(key===budgetPeriod?' selected':'')+'>'+label+'</option>').join('')+'</select>'+(budgetPeriod==='day'?'<input id="budget-date" type="date" aria-label="Дата доходов и расходов" value="'+date(0,range.start).toISOString().slice(0,10)+'">':'<select id="period-filter" aria-label="Период">'+ranges.map(period=>'<option value="'+period.start+'"'+(period.start===range.start?' selected':'')+'>'+period.label+'</option>').join('')+'</select>')+'</div>';
  const obligations=debtTotals();
  const totalBalance=totals.reduce((a,b)=>a+b,0);
  const ownBalance=(obligations.owed>0 || obligations.due>0)
    ? '<span class="net-balance">('+money(totalBalance-obligations.owed)+' без долгов и кредитов)</span>' : '';
  const accountTotal='<div class="metric"><small>На всех счетах</small><strong>'+money(totalBalance)+'</strong>'+ownBalance+'</div>';
  const sections={
    totals:'<div class="totals">'+accountTotal+metric('Расходы за период',sum(visible))+metric('Доходы за период',sum(income))+'</div>',
    accounts:panel(budgetSections.accounts,accountCards(totals)),
    chart:panel(budgetSections.chart,filters+budgetChart),
    investigation:investigation.card(),
    recurring:panel(budgetSections.recurring,'<a class="outline" href="#budget/recurring">Открыть</a>'),
    debts:'<section class="panel debts-overview"><div class="section-head"><h2>'+budgetSections.debts+'</h2><a class="outline" href="#budget/debts">Открыть</a></div><div class="totals">'+metric('Я должен',obligations.owed)+metric('Мне должны',obligations.due)+'</div></section>',
    operations:panel(historyTitle,scopes+history),
    categories:panel(budgetSections.categories,rankList(ranks(visible)))
  };
  const intro='<div class="intro budget-intro"><div><h1>Бюджет</h1>'+button('⇅ Порядок разделов','budget-order','quiet')+'</div><div class="actions">'+button('Перевод','transfer')+button('+ Доход','income')+button('+ Добавить улику','add','primary')+'</div></div>';
  return intro+sectionLayout(sections,sectionOrder(budgetSections,state.budgetOrder).filter(key=>sections[key]),['totals','debts','investigation']);
}
function sectionLayout(sections,order,wide) {
  const rows=[];
  for(let i=0;i<order.length;i++){
    const key=order[i],next=order[i+1];
    // Preserve the case sidebar when clues or links follow the board.
    if(key==='board' && ['recent','links'].includes(next)){
      const side=[];
      while(['recent','links'].includes(order[i+1]))side.push(sections[order[++i]]);
      rows.push('<div class="columns">'+sections.board+'<div class="stack">'+side.join('')+'</div></div>');
    }else if(!wide.includes(key) && next && !wide.includes(next)){
      rows.push('<div class="split">'+sections[key]+sections[next]+'</div>');
      i++;
    }else rows.push(sections[key]);
  }
  return '<div class="page-sections">'+rows.join('')+'</div>';
}
function debtTotals() {
  return (state.debts ?? []).reduce((totals,debt,i)=>{
    totals[debt.type==='lent'?'due':'owed']+=debtBalance(i);
    return totals;
  },{due:0,owed:0});
}
function debtsPage() {
  const totals=debtTotals();
  const debts=state.debts ?? [];
  const cards=(label,outgoing)=>{
    const matching=debts.map((debt,i)=>({...debt,i})).filter(debt=>(debt.type==='lent')===outgoing);
    return panel(label,matching.map(debt=>{
      const remaining=debtBalance(debt.i);
      const entry=state.debtMoves.findIndex(move=>move.debt===debt.i && move.action==='open');
      const principal=state.debtMoves[entry]?.amount ?? 0;
      return '<div class="debt-card"><div class="row"><div><small>'+debtTypes[debt.type]+'</small><h3>'+escape(debt.name)+'</h3></div><strong class="amount">'+money(remaining)+'</strong></div><div class="row"><span class="muted">'+(remaining>0?'Остаток из '+money(principal):'Погашено')+'</span><div class="actions">'+button('Изменить','edit-debt-move:'+entry,'quiet')+(remaining>0?button(outgoing?'Мне вернули':'Я погасил','pay-debt:'+debt.i):'')+'</div></div></div>';
    }).join('') || '<p class="muted">Записей пока нет.</p>');
  };
  return '<div class="intro"><div><a class="quiet" href="#budget">← Бюджет</a><h1>Кредиты и долги</h1></div>'+button('+ Кредит или долг','add-debt','primary')+'</div><div class="totals">'+metric('Я должен',totals.owed)+metric('Мне должны',totals.due)+'</div><div class="split">'+cards('Я должен',false)+cards('Мне должны',true)+'</div>';
}
function rankList(list) {
  return list.map(item=>'<div class="row"><span>'+categoryLabel(item.i)+'</span><strong class="amount">'+money(item.total)+'</strong></div>').join('')||'<p class="muted">Расходов нет.</p>';
}
function activeArchive() {
  const match=location.hash.match(/^#archive\/(\d+)$/);
  return match ? state.archive[Number(match[1])] : null;
}
function archiveEntries(item) {
  const start=item.start ?? item.reports[0].week;
  const end=item.reports.at(-1).week;
  return item.entries ?? state.entries.filter(entry=>entry.week>=start && entry.week<=end);
}
function freezeExistingArchives() {
  for(const item of state.archive) item.entries ??= archiveEntries(item);
}
function archiveTotals(item) {
  return ranks(archiveEntries(item));
}
function topCategories(totals) {
  return totals.filter(entry=>entry.total===totals[0]?.total);
}
function caseAssessment(totals) {
  const top=topCategories(totals);
  const unresolved=top.some(entry=>entry.i===state.unknownSuspect);
  return {top,unresolved,leaders:unresolved?[]:top.map(entry=>entry.i)};
}
const coldCaseText='Не удалось найти виновного, дело отправлено в отдел «Висяки».';
function archiveSuspectWeeks(item) {
  const start=item.start ?? item.reports[0].week, result={};
  for(const record of item.reports) {
    for(const i of eligibleSuspects(record.version)) (result[i] ??= new Set()).add(record.week-start+1);
  }
  if(item.finalSuspects!==undefined) {
    const last=item.reports.at(-1);
    for(const i of eligibleSuspects(item.finalSuspects)) (result[i] ??= new Set()).add(last.week-start+1);
  } else if(!item.autoClosed && Number.isInteger(item.culprit) && eligibleSuspects([item.culprit]).length) {
    (result[item.culprit] ??= new Set()).add(item.reports.at(-1).week-start+1);
  }
  return Object.fromEntries(Object.entries(result).map(([i,weeks])=>[i,[...weeks].sort((a,b)=>a-b)]));
}
function archivePage() {
  const item=activeArchive();
  if(item) return archivedCasePage(item);
  const cards=state.archive.map((item,i)=>{
    const {top,unresolved}=caseAssessment(archiveTotals(item));
    const subjects=[...new Set([...top.map(entry=>entry.i),...eligibleSuspects(item.finalSuspects ?? item.reports.at(-1).version),...(item.finalSuspects===undefined && Number.isInteger(item.culprit) && item.culprit!==state.unknownSuspect?[item.culprit]:[])])].slice(0,4);
    return '<a class="archive-card" href="#archive/'+i+'"><div class="archive-preview">'+subjects.map(cat=>'<div class="archive-photo">'+portrait(cat)+'</div>').join('')+'</div><div class="archive-info"><h2>'+caseTitle(item.number,item.start ?? item.reports[0].week)+'</h2><p class="'+(unresolved?'cold-case-status':'muted')+'">'+(unresolved?coldCaseText:top.length?'Виновный за всё дело · '+top.map(entry=>categoryLabel(entry.i)).join(', '):'Расходов в деле нет')+'</p><strong>'+money(item.total)+'</strong><span>Открыть дело ↗</span></div></a>';
  });
  return '<div class="intro"><div><h1>Архив</h1><p class="muted">Закрытые расследования</p></div>'+(cards.length?button('Сделать доклад капитану','export-archive','primary'):'')+'</div>'+(cards.length?'<div class="archive-grid">'+cards.join('')+'</div>':panel('Закрытых дел пока нет','<p>Закрытые дела появятся здесь после воскресного отчёта.</p>'));
}
function archivedCasePage(item) {
  const last=item.reports.at(-1);
  const start=item.start ?? item.reports[0].week;
  const lastMarked=eligibleSuspects(item.finalSuspects ?? last.version);
  const weeksBySuspect=archiveSuspectWeeks(item);
  const marked=Object.keys(weeksBySuspect).map(Number);
  const totals=archiveTotals(item);
  const {top,unresolved,leaders}=caseAssessment(totals);
  const recorded=Array.from({length:item.categoryCount ?? defaultCategories.length},(_,i)=>i).filter(categoryVisible);
  const visible=[...new Set([...recorded,...totals.map(entry=>entry.i),...marked,...(Number.isInteger(item.culprit)?[item.culprit]:[]),...item.links.flatMap(link=>[link.a,link.b])])];
  const board='<section class="board"><div class="section-head"><h2>Сохранённая доска</h2><span class="muted">Суммы за всё дело</span></div><div class="wall archived-wall">'+suspectCards(visible,totals,marked,false,leaders,weeksBySuspect)+'</div><div class="board-note archive-legend"><span>Надпись — недели, когда портрет был под подозрением; отсчёт с начала дела</span><span>Красный крест — виновный за всё дело</span></div></section>';
  const reports=item.reports.slice().reverse().map((record,i)=>'<details class="archive-week"'+(i===0?' open':'')+'><summary>'+weekLabel(record.week)+'</summary>'+renderReport(record)+button('Доклад за неделю','export-week:'+record.week)+'</details>').join('');
  const notes=item.links.map(link=>'<div class="row"><div><strong>'+categoryLabel(link.a)+' ↔ '+categoryLabel(link.b)+'</strong>'+(link.note?'<small>'+escape(link.note)+'</small>':'')+'</div></div>').join('');
  const outcome=unresolved?coldCaseText:top.length?'Виновный за всё дело · '+top.map(entry=>categoryLabel(entry.i)).join(', ')+' · '+money(top[0].total):'Расходов в деле нет';
  const decision=item.finalSuspects!==undefined?(lastMarked.length?'<p class="muted">Версия детектива · '+lastMarked.map(categoryLabel).join(', ')+'</p>':''):(!Number.isInteger(item.culprit) || item.culprit===state.unknownSuspect || leaders.includes(item.culprit)?'':'<p class="muted">Решение детектива · '+categoryLabel(item.culprit)+'</p>');
  const lastResult=weeklyResult(last);
  const score=unresolved?'<p class="case-score cold-case-status"><strong>'+coldCaseText+'</strong></p>':lastResult===true?'<p class="case-score"><strong>Подозреваемый заключён под стражу, дело передано в суд.</strong></p>':lastResult===false?'<p class="case-score"><strong>Подозреваемый не пойман.</strong></p>':lastMarked.length?'<p class="muted">Недостаточно данных, чтобы проверить версию последней недели.</p>':'<p class="muted">В последнюю неделю подозреваемые не выбраны.</p>';
  return '<div class="intro"><div><a class="quiet" href="#archive">← Все дела</a><h1 class="archive-title">'+caseTitle(item.number,start)+'</h1><p class="'+(unresolved?'cold-case-status':'muted')+'">'+outcome+'</p>'+decision+'</div>'+button('Сделать доклад капитану','export-case','primary')+'</div><div class="columns">'+board+'<div class="stack">'+panel('Твои версии',score+reports)+(notes?panel('Связи',notes):'')+'</div></div>'+caseAnalytics(start,last.week,archiveEntries(item));
}
function blankProfile() {
  const week=calendarPosition(currentDateTime().date).week;
  return {emptyProfile:true,week,start:week,number:1,version:null,links:[],history:[],archive:[],entries:[],transfers:[],income:[],last:0,demoAdded:true};
}
// Capture the original order once so resetting still works after moving links.
const navigation=$('aside nav');
const tabLinks=Object.fromEntries(Array.from(navigation.querySelectorAll('[data-tab]'),link=>[link.dataset.tab,link]));
const movableTabs=Object.fromEntries(Object.entries(tabLinks)
  .filter(([key])=>key!=='settings')
  .map(([key,link])=>[key,link.textContent]));
function renderNavigation(tab) {
  const order=sectionOrder(movableTabs,state.tabOrder);
  order.push('settings');
  order.forEach((key,index)=>{
    const link=tabLinks[key];
    if(navigation.children[index]!==link)navigation.insertBefore(link,navigation.children[index]);
    link.classList.toggle('active',key===tab);
    if(key===tab)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
}
function render() {
  const path=location.hash.slice(1).split('/')[0];
  const tab=Object.hasOwn(tabLinks,path)?path:'case';
  $('#report').hidden=['archive','notes','settings'].includes(tab);
  $('.sidebar-foot').textContent=state.emptyProfile?profileStore.active().name:'Демонстрационные данные';
  renderNavigation(tab);
  $('#breadcrumb').textContent = {case:'Текущее расследование',budget:'Учёт денег',archive:'Закрытые дела',notes:'Записи и списки',settings:'Настройки приложения'}[tab];
  const file=location.hash.startsWith('#case/detective');
  if(file)$('#breadcrumb').textContent='Личное дело';
  $('#main').innerHTML = file?career.page():location.hash==='#budget/investigation'?investigation.page():location.hash==='#budget/recurring'?recurring.page():location.hash==='#budget/debts'?debtsPage():{case:casePage,budget:budgetPage,archive:archivePage,notes:notesPage,settings:settingsPage}[tab]();
  drawThreads();
}
function open(title,body,handler) {
  $('#modal').innerHTML = '<div class="section-head"><h2 id="modal-title">'+title+'</h2><button class="x" aria-label="Закрыть" data-action="dismiss">×</button></div><div class="modal-body">'+body+'</div>';
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
  const form = $('#modal form');
  if (form && handler) form.onsubmit = event => {
    event.preventDefault();
    handler(new FormData(form),form);
  };
  $('#modal [autofocus]')?.focus();
}
function commit(message) {
  save(); modal.close(); render(); flash(message);
}
function field(name,label,html) {
  return '<label class="field">'+label+html.replace('NAME','name="'+name+'"')+'</label>';
}
const amountInput = '<input NAME type="number" step="0.01" min="0.01" max="999999999" required autofocus>';
const submit = label => '<div class="actions"><button class="primary" type="submit">'+label+'</button></div>';
function operationDateFields(time,entry) {
  const today=currentDateTime().date;
  const initialDate=entry ? dateKey(entry.week,entry.day) : calendarPosition(today).week===state.week ? today : dateKey(state.week,6);
  const dateInput=field('date','Дата','<input NAME type="date" required value="'+initialDate+'">');
  const timeInput=field('time','Время','<input NAME type="time"'+(entry?'':' required')+' value="'+escape(time)+'">');
  return '<div class="date-time-fields">'+dateInput+timeInput+'</div><div class="row"><span id="expense-weekday" class="muted" aria-live="polite"></span><button type="button" class="outline" id="expense-now">Сейчас</button></div>';
}
function wireOperationDate() {
  const form=$('#modal form');
  const updateDay=()=>{
    const {day}=calendarPosition(form.elements.date.value);
    $('#expense-weekday').textContent=days[day] ?? '';
  };
  form.elements.date.addEventListener('input',updateDay);
  $('#expense-now').addEventListener('click',()=>{
    const now=currentDateTime();
    form.elements.date.value=now.date;
    form.elements.time.value=now.time;
    updateDay();
  });
  updateDay();
}
function nextOperationOrder() {
  if(!state.lastOperationOrder) {
    state.lastOperationOrder=Math.max(0,...[...state.entries,...state.transfers,...(state.income ?? []),...(state.accountAdjustments ?? []),...(state.debtMoves ?? [])].map(item=>item.order ?? 0));
  }
  return ++state.lastOperationOrder;
}
function operationTiming(data,entry) {
  return {...calendarPosition(data.get('date')),time:data.get('time'),order:entry?.order ?? nextOperationOrder()};
}
function updateEarlierReports(weeks) {
  state.history=state.history.map(record=>weeks.includes(record.week) ? reportData(record.week,record.version) : record);
}
function saveEntry(list,index,entry) {
  if(list===state.entries||list===state.income)career.operation(entry,list[index],list===state.income);
  if(index===null) list.push(entry);
  else list[index]=entry;
}
function noteField(value,placeholder) {
  return field('note','Заметка','<input NAME maxlength="100" value="'+escape(value ?? '')+'" placeholder="'+placeholder+'">');
}
function amountField(label,entry) {
  return '<div class="amount-entry">'+field('amount',label,entry?amountInput.replace('required','value="'+entry.amount+'" required'):amountInput)+(calculatedAmount===null?'':'<button type="button" class="outline paste-calculation" data-action="paste-calc" aria-label="Вставить сумму из калькулятора" title="Вставить сумму из калькулятора">↙</button>')+'</div>';
}
function add(index=null) {
  const original=state.entries[index];
  open(original?'Редактировать расход':'Добавить улику','<form class="form">'+amountField('Сумма, ₽',original)+field('cat','Подозреваемый','<select NAME>'+categoryOptions(original?.cat ?? (categoryVisible(1)?1:categoryIndices()[0]))+'</select>')+accountChoices('account','Счёт оплаты',original?.account ?? state.last)+operationDateFields(original?original.time ?? '':state.lastExpenseTime ?? '',original)+noteField(original?.note,'Например, кофе по дороге на работу')+submit(original?'Сохранить изменения':'Сохранить улику')+(original?button('Удалить расход','delete-expense:'+index,'outline danger'):'')+'</form>',data=>{
    const account=Number(data.get('account'));
    const timing=operationTiming(data,original);
    freezeExistingArchives();
    saveEntry(state.entries,index,{...timing,cat:Number(data.get('cat')),account,amount:Number(data.get('amount')),note:data.get('note').trim(),recurringPayment:original?.recurringPayment,recurringPlanId:original?.recurringPlanId,investigationNote:original?.investigationNote});
    updateEarlierReports([original?.week,timing.week]);
    if(!original){
      state.last=account;
      state.lastExpenseTime=timing.time;
    }
    commit(original?'Расход обновлён':timing.week===state.week?'Улика добавлена':'Улика добавлена в бюджет за '+dateLabel(timing.week,timing.day));
  });
  wireOperationDate();
}
function confirmOperationDeletion(index,income) {
  const list=income?state.income:state.entries;
  const entry=list?.[index];
  if(!entry||entry.transferFee)return;
  const kind=income?'доход':'расход';
  open('Удалить '+kind+'?','<p>'+money(entry.amount)+' · '+caseDate.format(date(entry.week,entry.day))+'</p>'+
    '<form class="form"><div class="actions"><button type="button" class="outline" data-action="edit-'+
    (income?'income':'expense')+':'+index+'">Назад</button><button class="primary" type="submit">Удалить</button></div></form>',()=>{
      if(list[index]!==entry)return;
      if(!income)freezeExistingArchives();
      list.splice(index,1);
      if(!income)updateEarlierReports([entry.week]);
      commit(income?'Доход удалён':'Расход удалён');
    });
}
function accountEditor(index=null) {
  const original=accounts[index];
  const title=original?'Редактировать счёт':'Новый счёт';
  const nameField=field('name','Название счёта','<input NAME required maxlength="46" autofocus placeholder="Например, Карта для покупок" value="'+escape(original?.name ?? '')+'">');
  const current=original?Math.round(balances()[index]*100)/100:0;
  const amountField=field('balance',original?'Текущий остаток, ₽':'Начальный остаток, ₽','<input NAME type="number" step="0.01" min="-999999999" max="999999999" value="'+current+'" required>');
  const iconField=accountChoices('art','Иконка счёта',original?.art ?? 0,accountArt.map((name,art)=>({name,art})));
  const typeField=original?'':accountChoices('type','Тип счёта',0,accountTypes);
  open(title,'<form class="form">'+nameField+typeField+amountField+iconField+submit(original?'Сохранить счёт':'Создать счёт')+'</form>',(data,form)=>{
    const name=data.get('name').trim();
    if(!name || accounts.some((account,i)=>i!==index && accountVisible(i) && account.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))){
      form.elements.name.setCustomValidity(name?'Счёт с таким названием уже есть.':'Введи название счёта.');
      form.elements.name.reportValidity();
      return;
    }
    const art=Number(data.get('art')),balance=Number(data.get('balance'));
    if(original){
      const updated={...original,name,art};
      const difference=Math.round((balance-current)*100)/100;
      if(difference!==0){
        const now=currentDateTime();
        (state.accountAdjustments ??= []).push({...calendarPosition(now.date),time:now.time,order:nextOperationOrder(),account:index,amount:difference});
      }
      if(index<defaultAccounts.length) (state.accountOverrides ??= {})[index]={...state.accountOverrides?.[index],name,art};
      else state.customAccounts[index-defaultAccounts.length]=updated;
      accounts[index]=updated;
    }else{
      const account={name,art,type:Number(data.get('type')),opening:balance};
      (state.customAccounts ??= []).push(account);
      accounts.push(account);
    }
    commit(original?'Счёт обновлён':'Счёт добавлен');
  });
  const form=$('#modal form');
  form.elements.name.addEventListener('input',()=>form.elements.name.setCustomValidity(''));
  let manualIcon=false;
  form.addEventListener('change',event=>{
    if(event.target.name==='art') manualIcon=true;
    if(event.target.name==='type' && !manualIcon) form.elements.art.value=String(accountTypes[Number(event.target.value)].art);
  });
}
function addIncome(index=null) {
  const original=state.income?.[index];
  open(original?'Редактировать доход':'Добавить доход','<form class="form">'+amountField('Сумма, ₽',original)+accountChoices('account','На счёт',original?.account ?? (accountFilter<0?state.last:accountFilter))+operationDateFields(original?original.time ?? '':currentDateTime().time,original)+noteField(original?.note,'Например, зарплата')+submit(original?'Сохранить изменения':'Зачислить на счёт')+(original?button('Удалить доход','delete-income:'+index,'outline danger'):'')+'</form>',data=>{
    const account=Number(data.get('account'));
    saveEntry(state.income ??= [],index,{...operationTiming(data,original),account,amount:Number(data.get('amount')),note:data.get('note').trim()});
    commit(original?'Доход обновлён':'Доход зачислен на счёт');
  });
  wireOperationDate();
}
function debtEditor(index=null,moveIndex=null) {
  const original=state.debtMoves?.[moveIndex];
  const debtIndex=original?.debt ?? index;
  const debt=state.debts?.[debtIndex];
  const opening=original ? original.action==='open' : debtIndex===null;
  const title=opening?(debt?'Редактировать кредит или долг':'Добавить кредит или долг'):(original?'Редактировать погашение':'Записать погашение');
  const typeField=debt?'':field('type','Что записываем','<select NAME>'+Object.entries(debtTypes).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select>');
  const nameField=opening?field('name','Название','<input NAME required maxlength="70" value="'+escape(debt?.name ?? '')+'" placeholder="Например, кредит или имя человека">'):'<p>'+escape(debt.name)+'</p>';
  const reminder=debt?.reminder ?? {},reminderDate=reminder.date ?? currentDateTime().date,reminderTime=reminder.time ?? '18:00';
  const reminderDayOptions=[...Array.from({length:28},(_,i)=>'<option value="'+(i+1)+'"'+(Number(reminder.day)===i+1?' selected':'')+'>'+(i+1)+'-го числа</option>'),'<option value="last"'+(reminder.day==='last'?' selected':'')+'>В последний день месяца</option>'].join('');
  const reminderFields=opening?'<fieldset class="debt-reminder"><legend>Напоминание о долге</legend><label><input type="checkbox" name="reminderEnabled"'+(reminder.enabled?' checked':'')+'> Напоминать</label><div id="debt-reminder-controls"'+(reminder.enabled?'':' hidden')+'><label class="field" id="debt-reminder-date">Дата напоминания<input name="reminderDate" type="date" value="'+escape(reminderDate)+'"></label><label class="field" id="debt-reminder-day">Ежемесячно, число<select name="reminderDay">'+reminderDayOptions+'</select></label><label class="field">Время напоминания<input name="reminderTime" type="time" value="'+escape(reminderTime)+'"></label><p class="muted" id="debt-reminder-hint"></p></div></fieldset>':'';
  const cash=original ? original.account!==null : true;
  const selected=original?.account ?? state.last;
  const timing=operationDateFields(original?original.time ?? '':currentDateTime().time,original);
  open(title,'<form class="form">'+typeField+nameField+amountField('Сумма, ₽',original)+reminderFields+'<label><input type="checkbox" name="cash"'+(cash?' checked':'')+'> Отразить движение денег на счёте</label><div id="debt-account">'+accountChoices('account','Счёт',selected)+'</div>'+timing+'<p class="muted" id="debt-feedback" aria-live="polite"></p>'+submit(original?'Сохранить изменения':opening?'Добавить запись':'Записать погашение')+'</form>',(data,form)=>{
    const amount=Number(data.get('amount'));
    const outstanding=debt?debtBalance(debtIndex):0;
    const min=opening && original?Math.round((original.amount-outstanding)*100)/100:0;
    const max=!opening?Math.round((outstanding+(original?.amount ?? 0))*100)/100:Infinity;
    if(amount<min || amount>max){
      const error=opening?'Сумма меньше уже погашенной части.':'Нельзя погасить больше остатка '+money(max)+'.';
      $('#debt-feedback').textContent=error;
      form.elements.amount.setCustomValidity(error);
      form.elements.amount.reportValidity();
      return;
    }
    const debts=state.debts ??= [];
    let id=debtIndex;
    if(opening){
      const type=debt?.type ?? data.get('type'),reminder={enabled:data.has('reminderEnabled'),time:data.get('reminderTime') ?? '18:00'};
      if(type==='credit')reminder.day=data.get('reminderDay') ?? 'last';else reminder.date=data.get('reminderDate') ?? currentDateTime().date;
      if(reminder.enabled&&(!reminder.time||(type==='credit'&&!reminder.day)||(type!=='credit'&&!reminder.date))){
        $('#debt-feedback').textContent='Укажи дату или ежемесячный день и время напоминания.';return;
      }
      const item={...debt,type,name:data.get('name').trim(),reminder};
      if(!item.name){
        form.elements.name.setCustomValidity('Введи название.');
        form.elements.name.reportValidity();
        return;
      }
      if(id===null){id=debts.length;debts.push(item);}
      else debts[id]=item;
    }
    const account=data.has('cash')?Number(data.get('account')):null;
    saveEntry(state.debtMoves ??= [],moveIndex,{...operationTiming(data,original),debt:id,action:opening?'open':'pay',account,amount});
    career.debtChanged(id,state.debtMoves[moveIndex??(state.debtMoves.length-1)],original);
    commit(original?'Запись обновлена':opening?'Кредит или долг добавлен':'Погашение записано');
  });
  const form=$('#modal form');
  const update=()=>{
    $('#debt-account').hidden=!form.elements.cash.checked;
    $('#debt-account fieldset').disabled=!form.elements.cash.checked;
    form.elements.amount.setCustomValidity('');
    form.elements.name?.setCustomValidity('');
    const type=debt?.type ?? form.elements.type.value;
    if(opening){const enabled=form.elements.reminderEnabled.checked,credit=type==='credit';$('#debt-reminder-controls').hidden=!enabled;$('#debt-reminder-date').hidden=credit;$('#debt-reminder-day').hidden=!credit;$('#debt-reminder-hint').textContent=credit?'Для кредита напоминание будет повторяться каждый месяц.':'Для долга напоминание придёт один раз в выбранную дату.';}
    const inbound=debtDirection({type},opening?'open':'pay')>0;
    const account=Number(form.querySelector('input[name="account"]:checked').value);
    const feedback=$('#debt-feedback');
    feedback.textContent=!form.elements.cash.checked?'Изменится только сумма долга.':(inbound?'Зачисление · ':'Списание · ')+accounts[account].name;
  };
  form.addEventListener('input',update);
  update();
  wireOperationDate();
}
function transferFeeIndex(entry) {
  if(!entry) return -1;
  if(entry.order!==undefined) return state.entries.findIndex(fee=>fee.transferFee && fee.order===entry.order);
  const transfers=state.transfers.filter(item=>item.order===undefined && item.week===entry.week && item.day===entry.day && item.from===entry.from);
  if(transfers.length!==1) return -1;
  const candidates=state.entries.map((fee,i)=>({fee,i})).filter(({fee})=>fee.order===undefined && fee.cat===(categoryVisible(4)?4:state.unknownSuspect) &&
    fee.note==='Комиссия за перевод' && fee.week===entry.week && fee.day===entry.day && fee.account===entry.from);
  return candidates.length===1 ? candidates[0].i : -1;
}
function transfer(index=null) {
  const original=state.transfers[index];
  const feeIndex=transferFeeIndex(original);
  const previousFee=original?.fee ?? state.entries[feeIndex]?.amount ?? 0;
  const cents=value=>Math.round(Number(value)*100);
  const availableFor=from=>{
    let available=cents(balances()[from]);
    if(original?.from===from)available+=cents(original.amount)+cents(previousFee);
    if(original?.to===from)available-=cents(original.amount);
    return available;
  };
  const errorFor=(from,to,amount,fee)=>{
    if(from===to)return 'Выберите другой счёт получателя.';
    return amount>0 && cents(amount)+cents(fee)>availableFor(from)?'На счёте недостаточно средств с учётом комиссии.':'';
  };
  open(original?'Редактировать перевод':'Перевод между счетами','<form class="form">'+accountChoices('from','Со счёта',original?.from ?? 0,accounts,balances())+accountChoices('to','На счёт',original?.to ?? 1)+amountField('Сумма перевода, ₽',original)+field('fee','Комиссия, ₽','<input NAME type="number" step="0.01" min="0" max="999999999" placeholder="0" value="'+(previousFee || '')+'">')+operationDateFields(original?original.time ?? '':currentDateTime().time,original)+'<p class="muted" id="transfer-limit" aria-live="polite"></p><p class="muted transfer-summary" id="transfer-summary" aria-live="polite"></p>'+submit(original?'Сохранить изменения':'Записать перевод')+'</form>',(data,form)=>{
    const from=Number(data.get('from')),to=Number(data.get('to'));
    const amount=Number(data.get('amount')),fee=Number(data.get('fee'));
    const error=errorFor(from,to,amount,fee);
    if(error){
      update();
      if(from===to) form.querySelector('input[name="to"]:checked').focus();
      else form.elements.amount.reportValidity();
      return;
    }
    const timing=operationTiming(data,original);
    freezeExistingArchives();
    saveEntry(state.transfers,index,{...timing,from,to,amount,fee});
    if(feeIndex>=0) state.entries.splice(feeIndex,1);
    if(fee>0) state.entries.push({...timing,cat:categoryVisible(4)?4:state.unknownSuspect,account:from,amount:fee,note:'Комиссия за перевод',transferFee:true});
    updateEarlierReports([original?.week,timing.week]);
    commit(original?'Перевод обновлён':'Перевод записан');
  });
  const form=$('#modal form');
  const update=()=>{
    const from=Number(form.elements.from.value),to=Number(form.elements.to.value);
    const amount=Number(form.elements.amount.value),fee=Number(form.elements.fee.value);
    const available=Math.max(0,availableFor(from)-cents(fee))/100;
    $('#transfer-limit').textContent='Можно перевести '+money(available)+(fee>0?' с учётом комиссии':'');
    const error=errorFor(from,to,amount,fee);
    form.elements.amount.setCustomValidity(from===to?'':error);
    const summary=$('#transfer-summary');
    summary.classList.toggle('form-error',Boolean(error));
    summary.textContent=error || (amount>0?'Спишется '+money((cents(amount)+cents(fee))/100)+' · Зачислится '+money(amount):'');
  };
  form.addEventListener('input',update);
  update();
  wireOperationDate();
}
function suspectEditor(index=null) {
  const current=index===null?null:categories[index];
  const used=new Set(categories.map((_,i)=>portraitSlot(i)));
  const pickRandom=choices=>{
    const unused=choices.filter(slot=>!used.has(slot));
    const pool=unused.length?unused:choices;
    return pool[Math.floor(Math.random()*pool.length)];
  };
  let chosen=index===null?pickRandom(portraitChoices.people):portraitSlot(index);
  let portraitGroup=index!==null&&portraitSlot(index)>=32?'animals':'people';
  const filters='<div class="portrait-group-tabs" role="tablist" aria-label="Раздел портретов"><button type="button" class="outline" role="tab" data-portrait-group="people">Люди</button><button type="button" class="outline" role="tab" data-portrait-group="animals">Животные</button></div>';
  open(current?'Редактировать подозреваемого':'Добавить подозреваемого','<form class="form">'+field('name','Название категории','<input NAME required maxlength="46" autofocus placeholder="Например, Подписки" value="'+escape(current ?? '')+'">')+filters+'<div class="row"><div id="portrait-preview" class="picker-preview"></div><button type="button" class="outline" id="random-portrait">Случайный портрет</button></div><details id="portrait-picker"><summary>Выбрать вручную</summary><div class="version-grid portrait-picker-grid" role="group" aria-label="Галерея портретов"></div></details>'+submit(current?'Сохранить изменения':'Добавить подозреваемого')+'</form>',(data,form)=>{
    const name=data.get('name').trim();
    if(!name || categories.some((category,i)=>i!==index && categoryVisible(i) && category.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))){
      form.elements.name.setCustomValidity(name?'Такая категория уже есть.':'Введи название категории.');
      form.elements.name.reportValidity();
      return;
    }
    const suspect={name,portrait:chosen};
    if(index===null){
      (state.customSuspects ??= []).push(suspect);
      categories.push(name);
    }else{
      if(index<defaultCategories.length) (state.suspectOverrides ??= {})[index]=suspect;
      else state.customSuspects[index-defaultCategories.length]=suspect;
      categories[index]=name;
    }
    commit(index===null?'Подозреваемый добавлен':'Подозреваемый обновлён');
  });
  const form=$('#modal form');
  const grid=$('.portrait-picker-grid');
  const groupButtons=Array.from(form.querySelectorAll('.portrait-group-tabs [data-portrait-group]'));
  function selectPortrait(slot) {
    chosen=slot;
    $('#portrait-preview').innerHTML=portraitImage(slot);
    grid.querySelectorAll('[data-slot]').forEach(card=>card.setAttribute('aria-pressed',String(Number(card.dataset.slot)===slot)));
  }
  function showPortraits() {
    const choices=portraitChoices[portraitGroup];
    groupButtons.forEach(button=>button.setAttribute('aria-selected',String(button.dataset.portraitGroup===portraitGroup)));
    grid.innerHTML=choices.map(slot=>{
      const label=slot===petsPortrait?'Кот, джек-рассел-терьер и три амадины':'Портрет '+(slot+1);
      return '<button type="button" class="portrait-option" data-slot="'+slot+'" aria-label="'+label+'">'+portraitImage(slot)+'</button>';
    }).join('');
    selectPortrait(choices.includes(chosen)?chosen:pickRandom(choices));
  }
  grid.addEventListener('click',event=>{
    const card=event.target.closest('[data-slot]');
    if(card) selectPortrait(Number(card.dataset.slot));
  });
  $('#random-portrait').addEventListener('click',()=>{
    const choices=portraitChoices[portraitGroup].filter(slot=>slot!==chosen);
    selectPortrait(pickRandom(choices));
  });
  groupButtons.forEach(button=>button.addEventListener('click',()=>{portraitGroup=button.dataset.portraitGroup;showPortraits();}));
  form.elements.name.addEventListener('input',()=>form.elements.name.setCustomValidity(''));
  showPortraits();
}
function dossier(i,archived=null) {
  const start=archived ? archived.start ?? archived.reports[0].week : state.start;
  const end=archived ? archived.reports.at(-1).week : state.week;
  const entries=archived?archiveEntries(archived):state.entries;
  const list=entries.filter(e=>e.week>=start && e.week<=end && e.cat===i).sort(byNewest);
  open(categoryLabel(i),'<div class="dossier-frame">'+portrait(i)+'<strong>'+categoryLabel(i)+'</strong></div><div class="totals">'+metric('За неделю',sum(list.filter(e=>e.week===end)))+metric('За всё дело',sum(list))+'</div><div class="stack">'+(list.map(transaction).join('')||'<p class="muted">Улик пока нет.</p>')+'</div>'+(archived || i===state.unknownSuspect?'':'<div class="actions">'+button('Удалить','delete-suspect:'+i,'outline danger')+button('Редактировать','edit-suspect:'+i)+'</div>'));
}
function confirmDeleteSuspect(index) {
  if(!categoryVisible(index) || index===state.unknownSuspect)return;
  open('Удалить подозреваемого?','<p>«'+categoryLabel(index)+'» будет удалён из списка. Все его расходы и связанные записи, включая архивные дела и версии, перейдут к «Неизвестному». Итоги и результаты версий могут измениться.</p><form class="form"><div class="actions"><button type="button" class="outline" data-action="dismiss">Отмена</button><button type="submit" class="primary">Удалить и перенести</button></div></form>',()=>deleteSuspect(index));
}
function deleteSuspect(index) {
  if(!categoryVisible(index) || index===state.unknownSuspect)return;
  const before=structuredClone(state);
  try {
    freezeExistingArchives();
    let target=state.unknownSuspect;
    if(!Number.isInteger(target)) {
      target=categories.findIndex((name,i)=>i!==index && categoryVisible(i) && name.trim().toLocaleLowerCase('ru')==='неизвестный');
      if(target<0) {
        target=categories.length;
        (state.customSuspects ??= []).push({name:'Неизвестный',portrait:unknownPortrait});
        categories.push('Неизвестный');
      }
      state.unknownSuspect=target;
    }
    const remap=i=>i===index?target:i;
    const versions=value=>[...new Set(suspectIds(value).map(remap).filter(i=>i!==target))];
    const moveEntries=entries=>entries.forEach(entry=>{entry.cat=remap(entry.cat);});
    const moveLinks=links=>links.forEach(link=>{link.a=remap(link.a);link.b=remap(link.b);});
    const refreshReport=(record,entries)=>{
      const version=versions(record.version),list=ranks(entries.filter(entry=>entry.week===record.week));
      const leaders=list.filter(item=>item.total===list[0]?.total);
      return {...record,version,list,leaders,result:version.length && leaders.length?leaders.some(item=>version.includes(item.i)):null};
    };
    moveEntries(state.entries);
    moveLinks(state.links);
    if(state.version) {
      state.version.cats=versions(state.version.cats ?? state.version.cat);
      delete state.version.cat;
    }
    state.history=state.history.map(record=>refreshReport(record,state.entries));
    for(const item of state.archive) {
      moveEntries(item.entries);
      moveLinks(item.links);
      item.culprit=remap(item.culprit);
      if(item.culprit===target)item.culprit=null;
      if(item.finalSuspects!==undefined)item.finalSuspects=versions(item.finalSuspects);
      item.reports=item.reports.map(record=>refreshReport(record,item.entries));
    }
    (state.deletedSuspects ??= []).push(index);
    if(Array.isArray(state.boardOrder))state.boardOrder=state.boardOrder.filter(i=>i!==index);
    first=null;editing=false;
    commit('Данные перенесены к «Неизвестному»');
  } catch(error) {
    state=before;
    categories.splice(0,categories.length,...defaultCategories.map((name,i)=>state.suspectOverrides?.[i]?.name ?? name),...(state.customSuspects ?? []).map(suspect=>suspect.name));
    console.error(error);
    flash('Не удалось перенести данные. Подозреваемый не удалён.');
  }
}
function linkEditor(index, a, b) {
  const existing = state.links[index];
  const link = existing || {a,b,note:''};
  open(existing?'Изменить связь':'Связать подозреваемых','<form class="form">'+field('a','Первый подозреваемый','<select NAME>'+categoryOptions(link.a)+'</select>')+field('b','Второй подозреваемый','<select NAME>'+categoryOptions(link.b)+'</select>')+field('note','Заметка','<input NAME maxlength="120" value="'+escape(link.note)+'">')+'<div class="actions">'+(existing?'<button type="button" class="quiet" data-action="unlink:'+index+'">Удалить нитку</button>':'')+'<button class="primary">Сохранить связь</button></div></form>',(data,form)=>{
    const a=Number(data.get('a')), b=Number(data.get('b'));
    if(a===b){form.elements.b.setCustomValidity('Выберите другого подозреваемого.');form.elements.b.reportValidity();return;}
    const newLink={a,b,note:data.get('note').trim()};
    if(existing)state.links[index]=newLink; else {state.links.push(newLink);career.event('links');}
    first=null; commit('Связь сохранена');
  });
  $('#modal form').addEventListener('input',event=>event.currentTarget.elements.b.setCustomValidity(''));
}
function reportData(week=state.week,selected=state.version?.week===week ? state.version.cats ?? state.version.cat : []) {
  const list=ranks(rows(week));
  const leaders=list.filter(item=>item.total===list[0]?.total);
  const version=eligibleSuspects(selected);
  const result=version.length && leaders.length ? leaders.some(item=>version.includes(item.i)) : null;
  return {week,list,leaders,version,result};
}
function weeklyResult(record) {
  const version=eligibleSuspects(record.version);
  return version.length && record.leaders.length?record.leaders.some(item=>version.includes(item.i)):null;
}
function renderReport(record) {
  const {week,leaders,list}=record;
  const result=weeklyResult(record);
  const version=eligibleSuspects(record.version);
  const hits=leaders.filter(item=>version.includes(item.i));
  const hitIds=new Set(hits.map(item=>item.i));
  const matchLabel=i=>'<span class="report-match">'+categoryLabel(i)+'</span>';
  return '<p class="muted">'+weekLabel(week)+'</p>'+(version.length?'<div class="report-result '+(result===true?'report-result-success':result===false?'report-result-miss':'report-result-neutral')+'"><strong>'+(result===null?'Нет данных для проверки':result?'<span class="report-result-icon" aria-hidden="true">✓</span> Версия подтвердилась':'<span class="report-result-icon" aria-hidden="true">✕</span> Версия не подтвердилась')+'</strong><p>Твоя версия · '+version.map(i=>hitIds.has(i)?matchLabel(i):categoryLabel(i)).join(', ')+'</p>'+(hits.length?'<p>Совпадение · '+hits.map(item=>matchLabel(item.i)).join(', ')+'</p>':'')+'</div>':'')+(leaders.length?'<p><strong>Больше всего ушло на '+leaders.map(l=>categoryLabel(l.i)).join(' и ')+' · '+money(leaders[0].total)+'</strong></p>':'')+'<section class="panel"><div class="panel-body">'+rankList(list)+'</div></section>';
}
function decisionAllowed() {
  const now=new Date();
  const key=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const today=calendarPosition(key);
  return !!state.ignoreDecisionDate || today.week>state.week || (today.week===state.week && today.day>=5);
}
function report(week=state.week) {
  const selected=Number.isInteger(week) && week>=state.start && week<=state.week?week:state.week;
  const record=selected===state.week?reportData():state.history.find(item=>item.week===selected) ?? reportData(selected,[]);
  const options=Array.from({length:state.week-state.start+1},(_,i)=>{const w=state.start+i;return '<option value="'+w+'"'+(w===selected?' selected':'')+'>'+weekLabel(w)+'</option>';}).join('');
  const disabled=selected!==state.week || !decisionAllowed();
  open('Итоги недели','<label class="field">Неделя расследования<select id="report-week">'+options+'</select></label>'+renderReport(record)+'<p class="muted">Закрыть или продолжить дело можно в последние два дня текущей недели расследования — в субботу и воскресенье.</p><div class="actions"><button type="button" class="outline" data-action="closeCase"'+(disabled?' disabled':'')+'>Закрыть дело</button><button type="button" class="primary" data-action="continue"'+(disabled?' disabled':'')+'>Продолжить</button></div><div>'+button('Доклад капитану','active-case-report','outline')+'</div>');
}
function advance() {
  const record=reportData();
  career.decision(record);
  state.history.push(record);
  state.week++;
}
function suspectPicker(marked, single=false) {
  const type=single?'radio':'checkbox', field=single?'culprit':'version';
  const week=rows(),all=state.entries.filter(entry=>entry.week>=state.start && entry.week<=state.week);
  const cards=selectableSuspects().map(i=>'<label class="version-card"><input type="'+type+'" name="'+field+'" value="'+i+'"'+(marked.includes(i)?' checked':'')+'><span>'+portrait(i)+'<strong>'+categoryLabel(i)+'</strong><span class="suspect-amounts"><span>Неделя: '+money(sum(week.filter(entry=>entry.cat===i)))+'</span><span>Дело: '+money(sum(all.filter(entry=>entry.cat===i)))+'</span></span></span></label>').join('');
  return '<div class="version-grid compact-suspects" role="group" aria-label="Подозреваемые">'+cards+'</div>';
}
function continueCase() {
  if(!decisionAllowed()){report();return;}
  const marked = eligibleSuspects(state.version?.cats ?? state.version?.cat);
  open('Версия на следующую неделю','<p>Отметь до трёх подозреваемых. Чтобы продолжить без версии, оставь портреты без отметок.</p><form class="form">'+suspectPicker(marked)+'<div class="row"><p class="muted" id="version-count" role="status"></p><button class="quiet" type="button" id="clear-version">Снять отметки</button></div><div class="actions"><button class="outline" type="button" data-action="back-to-week-report">Назад</button><button class="primary" type="submit">Продолжить расследование</button></div></form>',data=>{
    if(!decisionAllowed()){report();return;}
    const cats=eligibleSuspects(data.getAll('version').map(Number)).slice(0,MAX_SUSPECTS);
    advance(); state.version=cats.length?{cats,week:state.week}:null;
    if(!state.demoAdded){state.entries.push(...seed(nextSample,state.week));state.demoAdded=true;}
    showAll=cats.some(cat=>cat>=6);
    location.hash='case';
    commit('Началась новая неделя');
  });
  const form=$('#modal form');
  const choices=[...form.querySelectorAll('input[name="version"]')];
  const updateChoices=()=>{
    const count=choices.filter(choice=>choice.checked).length;
    for(const choice of choices) choice.disabled=!choice.checked && count>=MAX_SUSPECTS;
    $('#version-count').textContent='Выбрано '+count+' из '+MAX_SUSPECTS;
    $('#clear-version').disabled=count===0;
  };
  form.addEventListener('change',updateChoices);
  $('#clear-version').addEventListener('click',()=>{
    for(const choice of choices) choice.checked=false;
    updateChoices();
    choices[0]?.focus();
  });
  updateChoices();
}
function closeCase() {
  if(!decisionAllowed()){report();return;}
  if(!selectableSuspects().length){closeCasePreview([]);return;}
  if(state.week===state.start && state.history.length===0) {
    open('Закрыть дело','<p>Кого считаешь виновным? Выбери подозреваемого до просмотра итоговой доски.</p><form class="form">'+suspectPicker([],true)+'<div class="actions"><button class="outline" type="button" data-action="back-to-week-report">Назад</button><button class="primary" type="submit">Посмотреть итог дела</button></div></form>',(data,form)=>{
      const selected=data.get('culprit');
      if(selected===null){const firstChoice=form.querySelector('[name="culprit"]');firstChoice?.setCustomValidity('Выбери подозреваемого.');firstChoice?.reportValidity();return;}
      if(!decisionAllowed()){report();return;}
      const chosen=Number(selected);
      if(!selectableSuspects().includes(chosen))return;
      closeCasePreview([chosen]);
    });
    $('#modal form').addEventListener('change',()=>$('#modal form').querySelectorAll('[name="culprit"]').forEach(input=>input.setCustomValidity('')));
    return;
  }
  closeCasePreview(state.version?.week===state.week?eligibleSuspects(state.version.cats ?? state.version.cat):[]);
}
function closeCasePreview(marked) {
  if(!decisionAllowed()){report();return;}
  marked=eligibleSuspects(marked);
  const entries=state.entries.filter(e=>e.week>=state.start && e.week<=state.week);
  const totals=ranks(entries), {top,unresolved,leaders}=caseAssessment(totals);
  const visible=categoryIndices();
  const result=unresolved?coldCaseText:leaders.length?(marked.some(i=>leaders.includes(i))?'Твоя версия совпала с виновным за всё дело.':marked.length?'Твоя версия не совпала с виновным за всё дело.':'Версия на эту неделю не выбрана.'):'Расходов в деле нет — виновного определить нельзя.';
  const leaderLine=unresolved?'<p><strong>Наибольшие расходы:</strong> '+top.map(row=>categoryLabel(row.i)).join(', ')+' · '+money(top[0].total)+'</p>':'<p><strong>Виновный за всё дело:</strong> '+(leaders.length?leaders.map(categoryLabel).join(', ')+' · '+money(totals[0].total):'нет расходов')+'</p>';
  open('Итог дела','<div class="case-close-preview"><p'+(unresolved?' class="cold-case-status"':'')+'>'+escape(result)+'</p><p><strong>Подозреваемые:</strong> '+(marked.length?marked.map(categoryLabel).join(', '):'не выбраны')+'</p>'+leaderLine+'<section class="board"><div class="section-head"><h2>Итоговая доска</h2><span class="muted">Суммы за всё дело</span></div><div class="wall">'+suspectCards(visible,totals,marked,false,leaders)+'</div><div class="board-note">Бордовый круг — твоя версия · Красный крест — виновный за всё дело</div></section><form class="form">'+submit('Закрыть дело')+'</form></div>',()=>{
    if(!decisionAllowed()){report();return;}
    const record=state.week===state.start?reportData(state.week,marked):reportData();
    state.archive.push({number:state.number,start:state.start,categoryCount:categories.length,culprit:leaders[0] ?? null,finalSuspects:marked.slice(),entries,total:sum(entries),links:state.links,reports:[...state.history,record]});
    career.decision(record,state.archive.at(-1));
    state.week++; state.start=state.week; state.number++; state.history=[]; state.version=null; state.links=[]; first=null; editing=false;
    location.hash='case';
    commit('Дело закрыто. Открыто новое дело');
  });
  drawThreads($('#modal .wall'));
}
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]');
  if(!target) return;
  const [action,value]=target.dataset.action.split(':');
  const i=Number(value);
  switch(action){
    case 'notification-settings':open('Уведомления',reminderSettings());break;
    case 'budget-order':editSectionOrder(budgetSections,'budgetOrder');break;
    case 'case-order':editSectionOrder(caseSections,'caseOrder');break;
    case 'add':add();break;
    case 'paste-calc':{
      const amount=$('#modal form [name="amount"]');
      if(amount&&calculatedAmount!==null){amount.value=String(calculatedAmount);amount.dispatchEvent(new Event('input',{bubbles:true}));amount.focus();flash('Сумма вставлена из калькулятора');}
      break;
    }
    case 'new-suspect':suspectEditor();break;
    case 'edit-suspect':suspectEditor(i);break;
    case 'delete-suspect':confirmDeleteSuspect(i);break;
    case 'transfer':transfer();break;
    case 'income':addIncome();break;
    case 'add-account':accountEditor();break;
    case 'edit-account':accountEditor(i);break;
    case 'dismiss':modal.close();break;
    case 'continue':continueCase();break;
    case 'back-to-week-report':report();break;
    case 'closeCase':closeCase();break;
    case 'edit':editing=!editing;first=null;render();break;
    case 'expand':showAll=!showAll;first=null;render();break;
    case 'portrait':
      if(!editing){dossier(i);break;}
      if(first===null || first===i){first=first===i?null:i;render();break;}
      linkEditor(state.links.findIndex(link=>(link.a===first&&link.b===i)||(link.a===i&&link.b===first)),first,i);
      break;
    case 'thread':linkEditor(i);break;
    case 'unlink':state.links.splice(i,1);first=null;commit('Связь удалена');break;
    case 'budget-bucket': {
      const hourlyScroll=$('.hourly-chart')?.scrollLeft;
      budgetBucket=budgetBucket===i?-1:i;
      render();
      if(hourlyScroll!==undefined)$('.hourly-chart').scrollLeft=hourlyScroll;
      document.querySelector('[data-action="budget-bucket:'+i+'"]')?.focus({preventScroll:true});
      break;
    }
    case 'all-operations':budgetBucket=-1;historyInPeriod=false;render();break;
    case 'period-operations':historyInPeriod=true;render();break;
    case 'account':
      accountFilter=accountFilter===i?-1:i;
      budgetBucket=-1;render();
      document.querySelector('[data-action="account:'+i+'"]')?.focus({preventScroll:true});
      break;
    case 'delete-expense':confirmOperationDeletion(i,false);break;
    case 'delete-income':confirmOperationDeletion(i,true);break;
    case 'edit-expense':add(i);break;
    case 'edit-income':addIncome(i);break;
    case 'edit-transfer':transfer(i);break;
    case 'add-debt':debtEditor();break;
    case 'pay-debt':debtEditor(i);break;
    case 'edit-debt-move':debtEditor(null,i);break;
    case 'archive-portrait':dossier(i,activeArchive());break;
    case 'case-day':
      caseDay=caseDay===i?-1:i;
      render();
      document.querySelector('[data-action="case-day:'+i+'"]')?.focus({preventScroll:true});
      break;
  }
});
document.addEventListener('change',event=>{
  if(event.target.id==='report-week') report(Number(event.target.value));
  if(event.target.id==='ignore-decision-date') {state.ignoreDecisionDate=event.target.checked;save();}
});
document.addEventListener('keydown',event=>{
  if(event.target.matches('.thread-hit') && ['Enter',' '].includes(event.key)){event.preventDefault();linkEditor(Number(event.target.dataset.action.split(':')[1]));}
});
document.addEventListener('change',event=>{
  if(event.target.id==='case-week'){caseWeek=Number(event.target.value);caseDay=-1;render();$('#case-week').focus({preventScroll:true});return;}
  if(!['budget-period','period-filter','budget-date'].includes(event.target.id))return;
  const {id,value}=event.target;
  if(id==='budget-period') budgetPeriod=value;
  if(id==='period-filter') budgetAnchor=Number(value);
  if(id==='budget-date'){
    if(!value){render();return;}
    const {week,day}=calendarPosition(value);
    budgetAnchor=week*7+day;
  }
  historyInPeriod=true;
  budgetBucket=-1;render();
  document.getElementById(id)?.focus({preventScroll:true});
});
$('#report').addEventListener('click',report);
window.addEventListener('hashchange',()=>{
  if(location.hash==='#budget'||state.career.last!==currentDateTime().date)save();
  if(location.hash.startsWith('#case/detective'))window.scrollTo(0,0);
  editing=false;first=null;caseWeek=null;caseDay=-1;render();});
window.addEventListener('resize',drawThreads);
save();
render();
setInterval(()=>{
  if(!document.hidden&&state.career.last!==currentDateTime().date){applyAutoClose();save();render();}
},60000);

// Career time follows the Moscow calendar. Investigation weeks may lag behind it.
const career = (() => {
  const ranksList = [
    [0,'Стажёр'],[400,'Помощник детектива'],[1000,'Детектив'],[3000,'Старший детектив'],
    [6000,'Инспектор'],[10000,'Старший инспектор'],[16000,'Капитан'],[25000,'Начальник отдела'],
    [40000,'Комиссар'],[65000,'Начальник управления'],[100000,'Легенда сыска']
  ];
  const daily = {
    expense:['Добавить расход',15],income:['Добавить доход',15],detail:['Описать расход',9],
    task:['Завершить пункт списка',9],list:['Выполнить весь список',45],quiet:['Подтвердить день без расходов',30],
    note:['Создать заметку с текстом',15],backup:['Сохранить резервную копию за неделю',50],
    report:['Подготовить доклад за новую неделю',60],reminder:['Поставить напоминание о долге',20],
    timely:['Внести платёж по кредиту в срок',75],paid:['Погасить долг полностью',150],found:['Опознать расход «Неизвестного»',25]
  };
  const streaks={3:90,7:240,14:500,30:1200,365:15000};
  const penalties = {
    miss:['Версия не подтвердилась',20,'Настоящий виновник уже сам поверил в свою невиновность.'],
    escaped:['Виновный скрылся',50,'Кто оставил чёрный ход открытым?'],
    cold:['Дело отправлено в отдел «Висяки»',80,'Коллеги из соседнего отдела просят больше ничего им не присылать.'],
    late:['Пропущен срок решения по делу',40,'Календарь на стене висит для дела, детектив.'],
    misses:['Три ошибочные версии подряд',60,'Пора сменить информатора.'],
    absent:['Семь дней без учёта',60,'Мы уже начали расследование вашего исчезновения.'],
    debt:['Пропущен срок платежа',50,'Кредитор оказался настойчивее нашего следователя.'],
    limit:['Превышен недельный лимит',30,'Кошелёк подал заявление о пропаже денег.']
  };
  const medals = [
    ['Нюх на улики','Зарегистрировать 50 расходов',200],
    ['Кофе под арестом','Поймать «Кофе» при закрытии дела',300],
    ['Чековый барон','Зарегистрировать 500 расходов',1000],
    ['Шерлок Сдачи','Раскрыть дело с одним подозреваемым',500],
    ['Тихий кошелёк','Подтвердить 3 дня без расходов подряд',300],
    ['Без висяков','Раскрыть 5 дел подряд',1000],
    ['Долгобой','Погасить 3 долга',700],
    ['Жабий орден','Снизить расходы на 20% относительно предыдущего полного месяца',800],
    ['Первое дело','Закрыть первое расследование',100],
    ['Канцелярская крыса','Создать 50 заметок',150],
    ['Железная память','Вести учёт 100 дней подряд',1000],
    ['Клубок заговоров','Создать 20 связей на доске',150],
    ['Экстрасенс','Угадать 5 недельных версий подряд',500],
    ['Следствие затянулось','Вести одно дело 8 недель',200],
    ['Охотник за призраками','Закрыть 10 дел без трат у «Неизвестного»',400],
    ['Повелитель списков','Завершить 100 пунктов списков',250],
    ['Любимчик капитана','Подготовить доклады за 20 разных периодов',300],
    ['Финансовый хомяк','Получать больше, чем тратить, 3 месяца подряд',600],
    ['Побег из кредитного плена','Полностью погасить первый кредит',500],
    ['Архивариус','Закрыть 25 дел',750],
    ['Ночной детектив','Внести улику с полуночи до 05:00',50],
    ['Девять жизней','Раскрыть 9 дел',350],
    ['Миллион под наблюдением','Зарегистрировать доходы на 1 000 000 ₽',500],
    ['Легенда управления','Раскрыть 100 дел',2000],
    ['Правая рука капитана','Завершить все поручения 4 недели подряд',1500]
  ];
  // title, objective, reward, progress counter, target, optional eligibility condition
  const jobs = [
    [
      ['Бумажный след','Добавить описания к 5 расходам',75,'detail',5],
      ['Память как у рыбки','Создать 3 заметки с текстом',75,'note',3],
      ['Запасной аэродром','Сохранить резервную копию',75,'backup',1],
      ['Документы на стол','Подготовить доклад за прошлую неделю',100,'past',1,'past'],
      ['Свидетель найден','Опознать расход «Неизвестного»',100,'found',1,'unknown'],
      ['Бюрократ','Завершить список из 5 или более пунктов',100,'longList',1],
      ['Утренний патруль','Проверить бюджет до полудня в 3 разные даты',75,'morning',3,'three'],
      ['Тихий понедельник','Подтвердить день без расходов',100,'quiet',1],
      ['Допрос с пристрастием','Указать время и описание для 5 расходов',100,'precise',5],
      ['Проверка сейфа','Сверить остатки на всех активных счетах',100,'audit',1]
    ],[
      ['Операция «Тишина»','Подтвердить 2 дня без расходов',150,'quiet',2,'two'],
      ['Под прикрытием','Угадать лидера расходов недели',150,'hit',1,'prediction'],
      ['Чистая бухгалтерия','Завершить неделю без нераспределённых трат',150,'clean',1],
      ['Дежурство по городу','Вести учёт 5 дней подряд на этой неделе',150,'chain',5,'five'],
      ['Секретный архив','Подготовить доклады за два разных периода',125,'exports',2,'periods'],
      ['Контрольная закупка','Снизить траты по выбранной категории относительно прошлой недели',175,'category',1,'category'],
      ['Охота на мелочь','Описать все расходы недели меньше 300 ₽',150,'small',1],
      ['Дело привычки','Завершить 10 пунктов существующих списков',150,'planned',10,'plan'],
      ['Вежливый коллектор','Внести запланированный платёж в срок',175,'onTime',1,'due'],
      ['Денежный след','Указать счёт, время и описание у всех расходов недели',150,'complete',1]
    ],[
      ['Один выстрел','Раскрыть дело с одним подозреваемым',250,'single',1,'single'],
      ['Неделя железной дисциплины','Вести учёт 7 дней подряд',250,'chain',7,'seven'],
      ['Кошелёк под охраной','Подтвердить 3 дня без расходов',250,'quiet',3,'three'],
      ['Особо важное дело','Раскрыть дело',300,'solved',1,'prediction'],
      ['Экономический спецназ','Снизить недельные расходы на 15%',250,'economy',1,'previous'],
      ['Призраков не существует','Распределить все нераспознанные расходы, минимум 3',225,'clear',1,'ghosts'],
      ['Дело без единой помарки','Раскрыть дело, указав время и описание всех операций',300,'flawless',1,'prediction'],
      ['Капитан будет доволен','Вести учёт 7 дней и сохранить недельный доклад',275,'diligent',2,'seven'],
      ['Холодный расчёт','Снизить расходы по трём категориям за неделю',300,'lower',3,'trio'],
      ['Полная зачистка','Завершить все намеченные пункты, минимум 10',250,'fullPlan',1,'plan'],
      ['Бумажная работа','Выполнить 3 списка и подготовить доклад',100,'paperwork',4]
    ],[
      ['Агент 007','Подтвердить 7 дней без расходов за месяц',700,'quiet',7,'month7'],
      ['Двойной агент','Дважды подряд угадать недельную версию',500,'double',2,'fortnight'],
      ['Неприкасаемый','Провести полный месяц без взысканий',800,'perfect',1,'whole'],
      ['Большая чистка','Полностью погасить имеющийся долг',600,'oldDebt',1,'debts'],
      ['Финансовая разведка','Сохранить доклады за 4 разные недели',500,'weekly',4,'four'],
      ['Исчезнувшая зарплата','Распределить все расходы месяца по категориям',600,'clean',1],
      ['Детектив без выходных','Вести учёт каждый день месяца',1000,'every',1,'first'],
      ['Дело государственной важности','Раскрыть 3 дела за месяц',1200,'solved',3,'threeWeeks']
    ]
  ];
  const endChecks = ['clean','category','small','complete','economy','lower','perfect','every'];
  const reviews=['Вы вообще появлялись в управлении?','Вы способны на большее.','Хорошая работа, детектив.','Образцовая служба!'];
  const dayKey=e=>dateKey(e.week,e.day);
  const dayDiff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/DAY_MS);
  const shift=(key,n)=>new Date(Date.parse(key)+n*DAY_MS).toISOString().slice(0,10);
  const monthStart=key=>key.slice(0,7)+'-01';
  const nextMonth=key=>monthStart(shift(monthStart(key),32));
  const monday=key=>dateKey(calendarPosition(key).week,0);
  const when=()=>currentDateTime().date;
  const level=x=>ranksList.findLastIndex(([min])=>min<=x);
  const count=(p,k)=>p.c[k]||0;
  const bump=(p,k,n=1)=>p.c[k]=count(p,k)+n;
  const profile=()=>state.career;
  const totalUnknown=()=>state.entries.filter(e=>e.cat===state.unknownSuspect).length;
  const pending=()=> (state.notes||[]).flatMap(n=>n.tasks.filter(t=>!t.done));
  const activityDays=()=>new Set([...state.entries,...(state.income||[])].map(dayKey));
  const inPeriod=(list,p)=>list.filter(e=>dayKey(e)>=p.start&&dayKey(e)<p.end);
  function dueDate(debt,start) {
    const r=debt.reminder;
    if(!r?.enabled || debt.type==='lent')return '';
    if(debt.type!=='credit')return r.date||'';
    return r.day==='last'?shift(nextMonth(start),-1):monthStart(start).slice(0,8)+String(r.day).padStart(2,'0');
  }
  function dueIn(p) {
    return (state.debts||[]).some((d,i)=>debtBalance(i)>0&&[p.start,shift(p.end,-1)].some(day=>{
      const due=dueDate(d,day);
      return due>=when()&&due>=p.start&&due<p.end&&d.rewardedDue!==due;
    }));
  }
  function choices(p,tier){
    const left=dayDiff(p.end,when()),prior=rows(calendarPosition(p.start).week-1);
    const marked=eligibleSuspects(state.version?.cats??state.version?.cat);
    const prediction=state.week===state.start?selectableSuspects().length>0:marked.length>0;
    const pastWeek=calendarPosition(p.start).week-1;
    const past=state.history.some(r=>r.week===pastWeek)||state.archive.some(a=>a.reports.some(r=>r.week===pastWeek));
    const valid={past,unknown:totalUnknown(),ghosts:totalUnknown()>=3,
      three:left>=3,two:left>=2,five:left>=5,seven:left>=7,previous:prior.length,category:prior.length,
      trio:ranks(prior).length>=3,plan:p.plan>=10,due:dueIn(p),debts:p.debts.length,
      periods:state.history.length||state.archive.length||state.week>state.start,
      prediction,single:prediction&&marked.length<=1,
      month7:left>=7,fortnight:left>=14,whole:when()===p.start&&profile().fines,first:when()===p.start,
      four:state.history.length>=3||left>=22,threeWeeks:left>=15};
    return jobs[tier].map((j,i)=>i).filter(i=>!jobs[tier][i][5]||valid[jobs[tier][i][5]]);
  }
  function pick(p,tier,exclude=-1){
    const pool=choices(p,tier).filter(i=>i!==exclude);
    return pool[Math.floor(Math.random()*pool.length)]??exclude;
  }
  function period(start,monthly=false) {
    const p={start,end:monthly?nextMonth(start):shift(start,7),c:{},done:{},exports:[],monthly,
      plan:pending().length,debts:(state.debts||[]).map((_,i)=>i).filter(i=>debtBalance(i)>0)};
    if(!monthly){
      pending().forEach(t=>t.planned=start);
      p.cat=ranks(rows(calendarPosition(start).week-1))[0]?.i;
    }
    p.picks=monthly?{3:pick(p,3)}:{0:pick(p,0),1:pick(p,1),2:pick(p,2)};
    return p;
  }
  function log(label,xp,key=when(),remark=''){
    const g=profile();
    g.xp=Math.max(0,g.xp+xp);
    g.rank=Math.max(g.rank,level(g.xp));
    g.log.unshift({key,label,xp,remark});
    g.log.length=Math.min(120,g.log.length);
  }
  function medal(id,ok){
    const g=profile();
    if(!ok||g.medals[id])return;
    g.medals[id]=when();
    g.latestMedal=id;
    log('Медаль «'+medals[id][0]+'»',medals[id][2]);
  }
  function fine(...names){
    const g=profile(),w=g.week;
    if(!g.fines||!names.length)return;
    const [label,cost,remark]=names.map(n=>penalties[n]).sort((a,b)=>b[1]-a[1])[0];
    const amount=Math.min(cost,200-count(w,'fine'));
    if(amount<=0)return;
    bump(w,'fine',amount);
    bump(g.month,'fine',amount);
    log(label,-amount,when(),remark);
  }
  function event(name,n=1){
    const g=profile();
    for(const p of [g.week,g.month,g])bump(p,name,n);
    if(daily[name])log(daily[name][0],daily[name][1]*n);
  }
  function progress(p,k){
    if(!endChecks.includes(k)){
      if(k==='paperwork')return Math.min(count(p,'list'),3)+Number(count(p,'exports')>0);
      if(k==='clear')return Number(count(p,'found')>=3&&!totalUnknown());
      if(k==='diligent')return Number(count(p,'chain')>=7)+Number(count(p,'weekly')>0);
      if(k==='fullPlan')return Number(p.plan>=10&&count(p,'planned')>=p.plan);
      return count(p,k);
    }
    const list=inPeriod(state.entries,p),prev=rows(calendarPosition(p.start).week-1);
    const active=list.length>0||count(p,'quiet')>0;
    switch(k){
      case 'clean':return Number(active&&list.every(e=>e.cat!==state.unknownSuspect));
      case 'category':return Number(active&&sum(list.filter(e=>e.cat===p.cat))<sum(prev.filter(e=>e.cat===p.cat)));
      case 'small':return Number(list.some(e=>e.amount<300)&&list.every(e=>e.amount>=300||e.note?.trim()));
      case 'complete':return Number(list.length>0&&list.every(e=>e.note?.trim()&&e.time&&e.account!=null));
      case 'economy':return Number(active&&sum(prev)>0&&sum(list)<=sum(prev)*.85);
      case 'lower':return active?ranks(prev).filter(r=>sum(list.filter(e=>e.cat===r.i))<r.total).length:0;
      case 'perfect':return Number(!count(p,'fine')&&!p.disabled&&active);
      case 'every':return Number(count(p,'chain')>=dayDiff(p.end,p.start));
    }
  }
  const task=(p,t)=>jobs[t][p.picks[t]];
  const completed=p=>Object.keys(p.done).length;
  function assess(p,ended=false){
    for(const t of Object.keys(p.picks)){
      if(p.done[t])continue;
      const [title,,xp,k,target]=task(p,t);
      if((ended||!endChecks.includes(k))&&progress(p,k)>=target){
        p.done[t]=true;
        log((p.monthly?'Спецоперация':'Поручение')+' «'+title+'»',xp);
      }
    }
    if(!p.monthly&&completed(p)===3&&!p.premium){
      p.premium=true;
      log('Премия капитана',200);
      medal(24,profile().perfect>=3);
    }
  }
  function checkDays(){
    const g=profile(),today=when(),days=activityDays(),spending=new Set(state.entries.map(dayKey));
    for(const key of Object.keys(g.quiet)){
      if(spending.has(key)){
        delete g.quiet[key];
        for(const p of [g.week,g.month])if(key>=p.start&&key<p.end)bump(p,'quiet',-1);
        log('День без расходов отменён',-30);
      }else days.add(key);
    }
    const last=days.has(today)?today:shift(today,-1);
    let len=0,quiet=0;
    while(days.has(shift(last,-len)))len++;
    while(g.quiet[shift(last,-quiet)])quiet++;
    g.streak=len;
    for(const p of [g.week,g.month]){
      p.c.chain=Math.max(count(p,'chain'),Math.min(len,dayDiff(last,p.start)+1));
    }
    if(len){
      const start=shift(last,1-len);
      for(const [n,xp] of Object.entries(streaks)){
        if(len>=n&&(!g.series[n]||g.series[n]<start)){
          g.series[n]=shift(start,n-1);
          log('Непрерывный учёт · '+n+' дн.',xp);
        }
      }
    }
    medal(4,quiet>=3);
    medal(10,len>=100);
  }
  function check(){
    const g=profile();
    checkDays();
    const expenses=state.entries.filter(e=>!e.transferFee);
    medal(0,expenses.length>=50);medal(2,expenses.length>=500);
    medal(8,state.archive.length>0);medal(9,count(g,'noteCount')>=50);
    medal(11,count(g,'links')>=20);medal(13,state.history.length>=7||state.archive.some(a=>a.reports.length>=8));
    medal(15,count(g,'task')>=100);medal(16,g.exports.length>=20);
    medal(19,state.archive.length>=25);medal(21,count(g,'solved')>=9);
    medal(22,sum(state.income||[])>=1000000);medal(23,count(g,'solved')>=100);
    medal(6,count(g,'paid')>=3);
    const w=g.week;
    if(g.limit>0&&!w.limitHit&&sum(inPeriod(state.entries,w))>g.limit){
      w.limitHit=true;
      fine('limit');
    }
    assess(w);assess(g.month);
  }
  function closeMonth(p){
    const g=profile(),total=sum(inPeriod(state.entries,p));
    const previous=sum(inPeriod(state.entries,{start:monthStart(shift(p.start,-1)),end:p.start}));
    medal(7,previous>0&&(total>0||count(p,'quiet'))&&total<=previous*.8);
    g.surplus=sum(inPeriod(state.income||[],p))>total?g.surplus+1:0;
    medal(17,g.surplus>=3);
    assess(p,true);
    if(!p.done[3])log('Спецоперация завершена без награды · '+task(p,3)[0],0);
  }
  function closeWeek(p){
    const g=profile();
    if(!state.reminders?.autoClose&&state.week===calendarPosition(p.start).week)fine('late');

    assess(p,true);
    g.perfect=p.premium?g.perfect+1:0;
    medal(24,g.perfect>=4);
    log('Оценка капитана · '+completed(p)+' из 3',0,shift(p.end,-1),reviews[completed(p)]);
  }
  function overdue(start,end){
    const g=profile();
    (state.debts||[]).forEach((d,i)=>{
      const due=dueDate(d,start);
      if(!due||due<start||due>=end||due<g.started||g.overdue[i]===due)return;
      const moves=state.debtMoves.filter(m=>m.debt===i&&dayKey(m)<=due);
      if(!moves.some(m=>m.action==='open'))return;
      const paid=moves.filter(m=>m.action==='pay');
      if(d.type==='credit'&&paid.some(m=>monthStart(dayKey(m))===monthStart(due)))return;
      if(sum(moves.filter(m=>m.action==='open'))<=sum(paid))return;
      g.overdue[i]=due;
      fine('debt');
    });
  }
  function tick(){
    const today=when();
    let g=profile();
    if(!g){
      g=state.career={started:today,last:today,rank:0,xp:0,log:[],c:{},quiet:{},medals:{},exports:[],series:{},
        perfect:0,surplus:0,overdue:{},fines:true,limit:0};
      g.c.links=state.links.length+state.archive.reduce((s,a)=>s+(a.links?.length||0),0);
      g.c.noteCount=(state.notes||[]).filter(n=>n.type==='note').length;
      g.c.task=(state.notes||[]).flatMap(n=>n.tasks).filter(t=>t.done).length;
      for(const n of state.notes||[]){
        for(const t of n.tasks)if(t.done)t.credited=true;
        if(n.type==='note'?n.body:n.tasks.length&&n.tasks.every(t=>t.done))n.credited=true;
      }
      g.week=period(monday(today));g.month=period(monthStart(today),true);
      // Restore milestones from existing profiles without charging historical fines.
      for(const a of state.archive){
        for(const record of a.reports.slice(0,-1))decision(record,null,true);
        decision(a.reports.at(-1),a,true);
      }
      for(const record of state.history)decision(record,null,true);
      (state.debts||[]).forEach((debt,i)=>{
        debt.reminded=!!debt.reminder?.enabled;
        if(debtBalance(i)!==0)return;
        debt.settled=true;
        bump(g,'paid');
        medal(18,debt.type==='credit');
      });
    }
    // Settle elapsed periods chronologically, including the days the app was closed.
    const activity=g.last<today?activityDays():null;
    while(g.last<today){
      const until=[g.week.end,g.month.end,today].sort()[0];
      for(let d=g.last;d<until;d=shift(d,1)){
        g.inactive=activity.has(d)||g.quiet[d]?0:(g.inactive||0)+1;
        if(g.inactive&&g.inactive%7===0)fine('absent');
      }
      overdue(g.last,until);
      g.last=until;
      if(until===g.week.end){closeWeek(g.week);g.week=period(until);}
      if(until===g.month.end){closeMonth(g.month);g.month=period(until,true);}
    }
    if(location.hash==='#budget'&&currentDateTime().time<'12:00'&&g.week.morning!==today){
      g.week.morning=today;event('morning');
    }
    check();
  }
  function operation(entry,original,income=false){
    if(!original)event(income?'income':'expense');
    if(income)return;
    if(entry.note&&!original?.detailXP&&!original?.note)event('detail');
    entry.detailXP=!!(original?.detailXP||entry.note||original?.note);
    if(entry.time&&entry.note&&!original?.preciseXP)event('precise');
    entry.preciseXP=!!(original?.preciseXP||entry.time&&entry.note);
    if(original&&original.cat===state.unknownSuspect&&entry.cat!==state.unknownSuspect&&!original.foundXP){
      event('found');entry.foundXP=true;
    }else if(original?.foundXP)entry.foundXP=true;
    medal(20,!original&&currentDateTime().time<'05:00');
  }
  function noteSaved(n,original){
    if(n.type!=='note')return;
    if(!original)event('noteCount');
    if(n.body&&!n.credited){event('note');n.credited=true;}
  }
  function checked(n,t){
    if(!t.done)return;
    if(t.planned===profile().week.start){event('planned');delete t.planned;}
    if(t.credited)return;
    t.credited=true;event('task');
    if(!n.credited&&n.tasks.every(x=>x.done)){
      n.credited=true;event('list');
      if(n.tasks.length>=5)event('longList');
    }
  }
  function debtChanged(id,move,original){
    const g=profile(),d=state.debts[id];
    if(d.reminder?.enabled&&!d.reminded){event('reminder');d.reminded=true;}
    if(move.action!=='pay'||original)return;
    const day=dayKey(move),due=dueDate(d,day);
    if(due&&day<=due&&day<=when()&&d.rewardedDue!==due&&(d.type==='credit'||debtBalance(id)===0)){
      event('onTime');d.rewardedDue=due;
      if(d.type==='credit')event('timely');
    }
    if(debtBalance(id)===0&&!d.settled){
      d.settled=true;
      event('paid');
      medal(18,d.type==='credit');
      if(g.month.debts.includes(id))event('oldDebt');
    }
  }
  function decision(record,item,legacy=false){
    if(!record)return;
    const g=profile(),faults=[],hit=weeklyResult(record);
    g.hits=hit?(g.hits||0)+1:0;
    g.misses=hit===false?(g.misses||0)+1:0;
    medal(12,g.hits>=5);
    if(!legacy){
      if(hit)event('hit');
      g.month.c.double=Math.max(count(g.month,'double'),g.month.lastHit&&hit?2:hit?1:0);
      g.month.lastHit=!!hit;
      if(hit===false)faults.push(g.misses%3?'miss':'misses');
    }
    if(item){
      const picked=eligibleSuspects(item.finalSuspects??record.version);
      const {leaders,unresolved}=caseAssessment(archiveTotals(item));
      const caught=leaders.filter(i=>picked.includes(i));
      g.solvedChain=caught.length?(g.solvedChain||0)+1:0;
      if(caught.length){
        if(legacy)bump(g,'solved');else event('solved');
        medal(1,caught.some(i=>categories[i].trim().toLowerCase()==='кофе'));
        if(picked.length===1){medal(3,true);if(!legacy)event('single');}
        if(!legacy&&archiveEntries(item).every(e=>e.time&&e.note))event('flawless');
        medal(5,g.solvedChain>=5);
      }else if(unresolved)faults.push('cold');
      else if(leaders.length)faults.push('escaped');
      if(archiveEntries(item).length&&!archiveEntries(item).some(e=>e.cat===state.unknownSuspect))medal(14,bump(g,'known')>=10);
    }
    if(!legacy)fine(...faults);
  }
  function exported(filename){
    const g=profile(),match=filename.match(/^doklad-nedelya-(\d{4}-\d{2}-\d{2})$/);
    for(const p of [g.week,g.month]){
      if(p.exports.includes(filename))continue;
      p.exports.push(filename);bump(p,'exports');
      if(match)bump(p,'weekly');
      if(match?.[1]===shift(p.start,-7))bump(p,'past');
    }
    if(!g.exports.includes(filename)){
      g.exports.push(filename);
      if(match)event('report');
    }
    save();render();
  }
  function backup(){if(!count(profile().week,'backup'))event('backup');save();}
  function confirmDay(){
    const date=when(),g=profile();
    if(!g.quiet[date]&&!state.entries.some(e=>dayKey(e)===date)){
      g.quiet[date]=true;event('quiet');
    }
  }
  function replace(t){
    const w=profile().week;
    if(w.replaced||w.done[t]||![0,1,2].includes(t))return;
    const i=pick(w,t,w.picks[t]);
    if(i===w.picks[t])return;
    w.picks[t]=i;w.replaced=true;
  }
  function settings(){
    const g=profile();
    return '<form id="career-settings" class="form"><label><input type="checkbox" name="fines" '+(g.fines?'checked':'')+'> Служебные взыскания</label>'+
      '<label class="field">Лимит расходов на неделю, ₽<input name="limit" type="number" step="0.01" min="0" max="999999999" placeholder="Без лимита" value="'+(g.limit||'')+'"></label>'+
      '<p class="muted">Учитываются все счета. Оставь поле пустым, чтобы снять лимит. При превышении снимается до 30 XP один раз за неделю.</p>'+
      '<button class="primary">Сохранить</button><a href="#case/detective">Открыть досье →</a></form>';
  }
  const xp=n=>n.toLocaleString('ru-RU')+' XP';
  const displayDate=key=>new Date(key).toLocaleDateString('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'});
  const meter=(v,max)=>'<progress aria-hidden="true" max="'+max+'" value="'+Math.min(v,max)+'"></progress>';
  const badge=i=>{
    if(state.adminMode!==true && !profile().medals[i])return '<span class="badge-art badge-silhouette" aria-hidden="true"></span>';
    const sheet=1+Math.floor(i/8),col=i%4,row=Math.floor(i%8/4);
    // Each original sheet has two rows with different offsets for the ribbons.
    const style=i===24?'background-size:contain':'background-size:426.67% '+(row?'238%':'252.84%')+';background-position:'+([4,35.2,66.3,97.3][col])+'% '+(row?'82%':'0%');
    return '<span class="badge-art" aria-hidden="true" style="background-image:url(medals-'+sheet+'.png);'+style+'"></span>';
  };
  function epaulette(rank){
    return '<span class="rank-art" role="img" aria-label="Погоны · '+ranksList[rank][1]+'" style="background-position:'+((rank%4)*100/3)+'% '+(Math.floor(rank/4)*50)+'%"></span>';
  }
  function summary(compact=false){
    const g=profile(),[floor,title]=ranksList[g.rank],next=ranksList[g.rank+1];
    const label=next?'До «'+next[1]+'» ещё '+xp(next[0]-g.xp):'Высшая должность';
    return '<div class="file-cover">'+epaulette(g.rank)+'<div class="file-info"><span class="file-caption">'+(compact?'Досье детектива':escape(profileStore.active().name))+'</span>'+
      '<strong>'+title+'</strong><div>'+xp(g.xp)+' · '+Object.keys(g.medals).length+' из '+medals.length+' наград</div>'+
      meter(next?Math.max(0,g.xp-floor):1,next?next[0]-floor:1)+(compact?'<small>Поручения · '+completed(g.week)+' из 3　→</small>':'<small>'+label+'</small>')+'</div></div>';
  }
  function card(){return '<a href="#case/detective" class="file-link">'+summary(true)+'</a>';}
  const line=(label,value,extra='')=>'<div class="file-line"><div>'+escape(label)+(extra?'<small>'+escape(extra)+'</small>':'')+'</div><b>'+escape(value)+'</b></div>';
  const details=(title,body)=>'<details class="file-fold"><summary>'+title+'</summary>'+body+'</details>';
  function mission(p,t){
    const [title,desc,award,k,target]=task(p,t),done=p.done[t],n=done?target:Math.min(target,progress(p,k));
    const status=done?'Выполнено':endChecks.includes(k)?'Проверка в конце '+(p.monthly?'месяца':'недели'):n+' из '+target;
    const categoriesList=k==='category'&&!done?'<label>Категория <select id="job-category">'+ranks(rows(calendarPosition(p.start).week-1)).map(r=>'<option value="'+r.i+'" '+(r.i===p.cat?'selected':'')+'>'+categoryLabel(r.i)+'</option>').join('')+'</select></label>':'';
    const replaceable=!p.monthly&&!p.replaced&&!done&&choices(p,t).some(i=>i!==p.picks[t]);
    return '<article class="job tier-'+t+'"><div class="file-meta"><span>'+['Простое','Среднее','Сложное','Спецоперация'][t]+'</span><b>+'+xp(award)+'</b></div><h3>'+title+'</h3><p>'+desc+'</p>'+categoriesList+meter(n,target)+
      '<div class="file-meta"><span>'+(done?'✓ ':'')+status+'</span>'+(replaceable?button('Заменить','job-swap:'+t,'quiet'):'')+'</div></article>';
  }
  function missions(){
    const g=profile(),w=g.week,m=g.month,today=when(),done=completed(w);
    const spent=sum(state.entries.filter(e=>dayKey(e)===today)),quiet=g.quiet[today];
    const all=state.adminMode===true?jobs.map((set,t)=>details(['Простые','Средние','Сложные','Секретные'][t]+' · '+set.length,set.map(([name,desc,n])=>line(name,'+'+xp(n),desc)).join(''))).join(''):'';
    return '<div class="file-today panel"><div class="file-meta"><strong>Сегодня · '+displayDate(today)+'</strong><span>Учёт · '+g.streak+' дн.</span></div>'+
      (spent?'<p>Расходы за день · '+money(spent)+'</p>':quiet?'<p>✓ День без расходов подтверждён</p>':button('День без расходов · +30 XP','quiet-day','outline'))+
      (g.limit?'<p>Лимит недели · '+money(sum(inPeriod(state.entries,w)))+' из '+money(g.limit)+'</p>':'')+
      '<div class="file-controls">'+button('Сверить счета','check-accounts','quiet')+button('Доклад капитану','active-case-report','quiet')+'</div></div>'+
      '<div class="file-heading"><h2>Поручения капитана</h2><p>'+weekLabel(calendarPosition(w.start).week)+' · '+done+' из 3</p></div>'+
      '<section class="panel">'+[0,1,2].map(t=>mission(w,t)).join('')+'<div class="job-footer"><strong>'+(w.premium?'✓ Премия получена':'За все три задания')+' · +200 XP</strong><p>'+(w.replaced?'Замена использована':'Одна замена в неделю')+' · '+(g.perfect+(w.premium?1:0))+' отличных недель подряд</p></div></section>'+
      '<details class="dispatch" '+(m.opened||m.done[3]?'open':'')+'><summary><span>Совершенно секретно</span>Приказ на '+new Date(m.start).toLocaleString('ru-RU',{month:'long',timeZone:'UTC'})+'　⌄</summary>'+mission(m,3)+'</details>'+
      (all?details('Все поручения · '+jobs.flat().length,all):'');
  }
  function collection(){
    const g=profile();
    return '<p class="muted">Нажми на медаль, чтобы узнать условия получения. Награда выдаётся один раз.</p><div class="medal-grid">'+medals.map(([title,,bonus],id)=>
      '<button class="medal-tile" data-action="medal:'+id+'">'+badge(id)+'<strong>'+title+'</strong><small>'+(g.medals[id]?'✓ '+displayDate(g.medals[id]):'+'+xp(bonus))+'</small></button>').join('')+'</div>';
  }
  function logPage(){
    const g=profile();
    return '<section class="panel job">'+g.log.map(e=>line(e.label,e.xp?(e.xp>0?'+':'')+xp(e.xp):'',displayDate(e.key)+(e.remark?' · '+e.remark:''))).join('')+(g.log.length?'':'Здесь появятся начисления опыта и оценки капитана.')+'</section>';
  }
  function rules(){
    const g=profile();
    const rewards=Object.values(daily).map(([title,n])=>line(title,'+'+xp(n))).join('')+
      Object.entries(streaks).map(([n,bonus])=>line('Серия учёта · '+n+' дн.','+'+xp(bonus))).join('');
    return '<section class="panel job"><h2>Карьерная лестница</h2>'+ranksList.map(([n,title],i)=>'<div class="rank-row">'+epaulette(i)+line((i<=g.rank?'✓ ':'')+title,xp(n))+'</div>').join('')+'</section>'+
      details('За что дают опыт',rewards+'<p>Для серии нужны расходы, доходы или подтверждение дня без расходов. Каждый рубеж оплачивается один раз за серию.</p>')+
      details('Взыскания · '+count(g.week,'fine')+' из 200 XP',Object.values(penalties).map(([title,n])=>line(title,'−'+xp(n))).join('')+
      '<p>За одно событие применяется самое строгое взыскание. Опыт не опускается ниже нуля. Должности и медали сохраняются. Сроком платежа считается дата напоминания. Взыскания можно отключить в настройках досье.</p>')+
      '<p class="muted">Поручения обновляются в понедельник, спецоперации — первого числа. Время московское. Календарь досье независим от недель расследования.</p><a href="#settings">Настройки →</a>';
  }
  function page(){
    const views={jobs:['Задания',missions],medals:['Медали',collection],history:['Журнал',logPage],rules:['Карьера',rules]};
    const tab=location.hash.split('/')[2],active=Object.hasOwn(views,tab)?tab:'jobs';
    return '<div class="detective"><a href="#case" class="muted">← К делу</a><h1>Досье детектива</h1>'+summary()+
      '<div class="file-tabs">'+Object.entries(views).map(([id,[label]])=>'<a href="#case/detective/'+id+'" '+(active===id?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</div>'+
      views[active][1]()+'</div>';
  }
  function audit(){
    const amounts=balances();
    open('Сверка счетов','<form class="form"><p>Сравни остатки с фактическими и отметь проверенные счета.</p>'+accountIndices().map(i=>'<label><input type="checkbox" required> '+accountLabel(i)+' · '+money(amounts[i])+'</label>').join('')+submit('Подтвердить сверку')+'</form>',()=>{
      event('audit');commit('Счета сверены');
    });
  }
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-action]')?.dataset.action;
    if(!action)return;
    const [key,val]=action.split(':'),i=Number(val);
    if(key==='medal'&&medals[i]){
      const [name,desc,bonus]=medals[i],earned=profile().medals[i];
      open(name,'<div class="medal-view">'+badge(i)+'<p>'+desc+'</p><strong>'+(earned?'Получена '+displayDate(earned)+' · ':'')+'+'+xp(bonus)+'</strong></div>');
    }
    if(key==='quiet-day'){confirmDay();commit('День отмечен');}
    if(key==='check-accounts')audit();
    if(key==='job-swap')open('Заменить поручение?','<form class="form"><p>«'+task(profile().week,i)[0]+'» заменится другим заданием той же сложности. До понедельника замен больше не будет.</p>'+submit('Заменить поручение')+'</form>',()=>{
      replace(i);commit('Поручение заменено');
    });
  });
  document.addEventListener('toggle',e=>{
    if(e.target.matches?.('.dispatch')&&e.target.open&&!profile().month.opened){profile().month.opened=true;save();}
  },true);
  document.addEventListener('change',e=>{
    if(e.target.id==='job-category'){profile().week.cat=Number(e.target.value);save();render();}
  });
  document.addEventListener('submit',e=>{
    if(e.target.id!=='career-settings')return;
    e.preventDefault();
    const form=new FormData(e.target),g=profile();
    g.fines=form.has('fines');g.limit=Number(form.get('limit'));
    if(!g.fines)g.month.disabled=true;
    commit('Настройки досье сохранены');
  });
  function valid(g){
    if(g===undefined)return true;
    const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
    const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
    const counters=c=>obj(c)&&Object.values(c).every(Number.isFinite);
    function validPeriod(p,monthly){
      const ids=monthly?[3]:[0,1,2];
      return obj(p)&&p.monthly===monthly&&date(p.start)&&date(p.end)&&p.start<=g.last&&p.end>g.last&&
        p.end===(monthly?nextMonth(p.start):shift(p.start,7))&&obj(p.done)&&counters(p.c)&&Array.isArray(p.exports)&&
        Array.isArray(p.debts)&&obj(p.picks)&&Object.keys(p.picks).length===ids.length&&
        ids.every(i=>Number.isInteger(p.picks[i])&&jobs[i][p.picks[i]]);
    }
    return obj(g)&&date(g.started)&&g.started>='2000-01-01'&&date(g.last)&&g.last>=g.started&&Number.isInteger(g.rank)&&!!ranksList[g.rank]&&
      Number.isFinite(g.xp)&&g.xp>=0&&typeof g.fines==='boolean'&&Number.isFinite(g.limit)&&counters(g.c)&&Number.isInteger(g.perfect)&&
      Array.isArray(g.log)&&g.log.every(e=>obj(e)&&date(e.key)&&Number.isFinite(e.xp))&&Array.isArray(g.exports)&&
      obj(g.medals)&&obj(g.series)&&obj(g.overdue)&&obj(g.quiet)&&validPeriod(g.week,false)&&validPeriod(g.month,true);
  }
  return {tick,event,checked,operation,decision,noteSaved,debtChanged,exported,backup,settings,page,card,valid};
})();

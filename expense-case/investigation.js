const investigation=(()=>{
  const title='Тайное расследование';
  const enabled=()=>state.investigationEnabled!==false;
  const settings=()=>({days:7,small:300,growth:25,delta:1000,cat:'',hidden:[],...state.investigation});
  const day=e=>dateKey(e.week,e.day);
  const shift=(key,n)=>new Date(Date.parse(key)+n*DAY_MS).toISOString().slice(0,10);
  const time=e=>Date.parse(day(e)+'T'+e.time+'Z');
  function analyze(){
    const config=settings(), today=currentDateTime().date;
    const start=shift(today,1-config.days),previous=shift(start,-config.days);
    const all=state.entries.filter(e=>day(e)<=today);
    const current=all.filter(e=>day(e)>=start), prior=all.filter(e=>day(e)>=previous&&day(e)<start);
    const findings=[];
    const add=(id,name,description,entries=[])=>findings.push({id,name,description,entries});
    const ordered=xs=>[...xs].sort((a,b)=>b.amount-a.amount);
    for(const i of categoryIndices()){
      const a=current.filter(e=>e.cat===i), b=prior.filter(e=>e.cat===i);
      const spent=sum(a), base=sum(b);
      if(spent===base)continue;
      const change=spent-base, percent=base?Math.round(change/base*100):null;
      const watched=String(i)===config.cat&&percent>=config.growth&&change>=config.delta&&base>0;
      add(watched?'watch':'comparison',(watched?'Наблюдение · ':'Сравнение · ')+categories[i],
        money(spent)+' против '+money(base)+' за предыдущий период. '+(change>0?'+':'−')+money(Math.abs(change))+
        (percent===null?'':' ('+(percent>0?'+':'')+percent+'%)')+'. Покупок '+a.length+' против '+b.length+
        (a.length&&b.length?'. Средняя сумма '+money(spent/a.length)+' против '+money(base/b.length):'')+'.',ordered([...a,...b]));
    }
    const large=current.filter(e=>{
      const history=all.filter(x=>x.cat===e.cat&&day(x)<day(e)&&day(x)>=shift(day(e),-60)&&!x.investigationNote).map(x=>x.amount).sort((a,b)=>a-b);
      return !e.investigationNote&&history.length>=5&&e.amount>=2.5*history[Math.floor(history.length/2)];
    });
    if(large.length)add('large','Необычные траты','Суммы как минимум в 2,5 раза выше типичной для категории за предыдущие 60 дней.',ordered(large));
    const pairs=new Set();
    const timed=current.filter(e=>Number.isFinite(time(e))).sort((a,b)=>time(a)-time(b));
    timed.forEach((e,i)=>{
      for(let j=i-1;j>=0&&time(e)-time(timed[j])<=5*60000;j--){
        const other=timed[j];
        if(e.account===other.account&&e.amount===other.amount){pairs.add(other);pairs.add(e);}
      }
    });
    if(pairs.size)add('duplicates','Возможные повторы','Одинаковая сумма и счёт, между записями не больше пяти минут.',[...pairs]);
    const small=current.filter(e=>e.amount<=config.small);
    if(small.length)add('small','Мелочь под прикрытием',small.length+' покупок до '+money(config.small)+' на общую сумму '+money(sum(small)),small);
    if(current.length){
      const busiest=[...new Set(current.map(day))].sort((a,b)=>sum(current.filter(e=>day(e)===b))-sum(current.filter(e=>day(e)===a)))[0];
      const busiestEntries=current.filter(e=>day(e)===busiest);
      add('days','Самый затратный день',caseDate.format(new Date(busiest))+' · '+money(sum(busiestEntries)),busiestEntries);
      const byHour=Array.from({length:24},(_,h)=>timed.filter(e=>Number(e.time.slice(0,2))===h));
      const peak=byHour.reduce((best,x,i)=>sum(x)>sum(byHour[best])?i:best,0);
      if(timed.length)add('hours','Самый затратный час',String(peak).padStart(2,'0')+':00 · '+money(sum(byHour[peak]))+'. Учтено '+timed.length+' из '+current.length+' операций.',byHour[peak]);
      const weekends=current.filter(e=>[0,6].includes(new Date(day(e)).getUTCDay()));
      add('weekend','Будни и выходные','Будни · '+money(sum(current)-sum(weekends))+'. Выходные · '+money(sum(weekends)),current);
      const common=ranks(current).slice(0,2);
      if(common.length===2){
        const together=current.filter(e=>common.some(c=>c.i===e.cat)&&common.every(c=>current.some(x=>x.cat===c.i&&day(x)===day(e))));
        if(together.length)add('habits','Связанные привычки',common.map(c=>c.name).join(' и ')+' встречались вместе в '+new Set(together.map(day)).size+' дн. · '+money(sum(together)),together);
      }
    }
    const month=today.slice(0,7), end=new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7),1)).toISOString().slice(0,10);
    const thisMonth=all.filter(e=>day(e).startsWith(month));
    const remaining=Math.round((Date.parse(end)-Date.parse(today))/DAY_MS)-1;
    const scheduled=recurring.projectedBefore(end);
    const forecast=sum(thisMonth)+sum(scheduled)+sum(thisMonth.filter(e=>!e.recurringPayment))/Number(today.slice(-2))*remaining;
    if(thisMonth.length||scheduled.length)add('forecast','Прогноз до конца месяца','Около '+money(Math.round(forecast))+
      '. Уже потрачено '+money(sum(thisMonth))+', по расписанию ещё '+money(sum(scheduled))+'. Оценка по среднему темпу за '+Number(today.slice(-2))+' дн.',thisMonth);
    for(const account of accountIndices()){
      const items=scheduled.filter(p=>p.account===account);
      if(items.length)add('calendar','Денежный календарь · '+accounts[account].name,'После платежей до конца месяца останется '+money(balances()[account]-sum(items))+'.');
    }
    const subscriptions=new Map();
    all.filter(e=>e.recurringPlanId).sort(byNewest).forEach(e=>{
      const payments=subscriptions.get(e.recurringPlanId)??[];
      payments.push(e);subscriptions.set(e.recurringPlanId,payments);
    });
    for(const [a,b] of subscriptions.values()){
      if(b&&a.amount>b.amount)add('subscriptions','Подписка подорожала · '+a.note,money(b.amount)+' → '+money(a.amount),[a,b]);
    }
    const lastYear=month.replace(/^\d{4}/,y=>String(Number(y)-1));
    const seasonal=all.filter(e=>day(e).startsWith(lastYear)&&day(e).slice(-2)<=today.slice(-2));
    if(seasonal.length)add('seasonal','Сравнение с прошлым годом',money(sum(thisMonth))+' против '+money(sum(seasonal))+' за те же дни месяца.',[...thisMonth,...seasonal]);
    return {start,today,findings:findings.filter(f=>!config.hidden.includes(f.id))};
  }
  function card(){
    if(!enabled())return '';
    const {findings}=analyze();
    return panel('Выводы детектива',findings.slice(0,3).map(f=>'<p class="spaced"><strong>'+escape(f.name)+'</strong><br>'+escape(f.description)+'</p>').join('')+
      '<p class="spaced"><a class="quiet" href="#budget/investigation">Открыть расследование →</a></p>');
  }
  function page(){
    if(!enabled())return panel(title,'<p>Расследование отключено в настройках.</p><a href="#budget">← Бюджет</a>');
    const {start,today,findings}=analyze();
    return '<div class="intro"><div><a href="#budget">← Бюджет</a><h1>'+title+'</h1><p class="muted">'+start+' — '+today+'</p></div>'+
      button('Настройки','investigation-settings')+'</div><div class="page-sections">'+findings.map(f=>panel(escape(f.name),'<p>'+escape(f.description)+'</p>'+
      (f.entries.length?'<details class="spaced"><summary>Посмотреть операции · '+f.entries.length+'</summary>'+f.entries.map(e=>transaction(e)+
        (f.id==='large'?button('Плановая покупка','investigation-mark:'+state.entries.indexOf(e)+':planned','quiet')+button('Разовая трата','investigation-mark:'+state.entries.indexOf(e)+':once','quiet'):'')).join('')+'</details>':'')+
      button('Скрыть такие выводы','investigation-hide:'+f.id,'quiet'))).join('')+
      (!findings.length?panel('Выводы детектива','<p>Пока мало данных для анализа.</p>'):'')+
      panel('Сценарий экономии','<label class="field">Сократить расходы за неделю, ₽<input type="number" min="0" value="0" id="investigation-saving"></label><p class="spaced" id="investigation-estimate">За 4 недели · 0 ₽</p>')+'</div>';
  }
  function editor(){
    const c=settings();
    open('Настройки расследования','<form class="form"><label class="field">Период сравнения<select name="days">'+[7,14,30].map(n=>'<option '+(n===c.days?'selected':'')+' value="'+n+'">'+n+' дней</option>').join('')+'</select></label>'+
      '<label class="field">Порог мелких покупок, ₽<input name="small" type="number" min="1" required value="'+c.small+'"></label>'+
      '<label class="field">Категория под наблюдением<select name="cat"><option value="">Не выбрана</option>'+categoryIndices().map(i=>'<option value="'+i+'" '+(String(i)===c.cat?'selected':'')+'>'+categoryLabel(i)+'</option>').join('')+'</select></label>'+
      '<label class="field">Сообщать о росте от, %<input name="growth" type="number" min="1" required value="'+c.growth+'"></label>'+
      '<label class="field">Минимальная разница, ₽<input name="delta" type="number" min="1" required value="'+c.delta+'"></label>'+
      '<label><input name="reset" type="checkbox"> Вернуть скрытые выводы</label>'+submit('Сохранить')+'</form>',data=>{
        state.investigation={days:Number(data.get('days')),small:Number(data.get('small')),growth:Number(data.get('growth')),delta:Number(data.get('delta')),cat:data.get('cat'),hidden:data.has('reset')?[]:c.hidden};
        commit('Настройки сохранены');
      });
  }
  document.addEventListener('click',e=>{
    if(!enabled())return;
    const [action,value,mark]=(e.target.closest('[data-action]')?.dataset.action??'').split(':');
    if(action==='investigation-settings')editor();
    if(action==='investigation-hide'){state.investigation={...settings(),hidden:[...settings().hidden,value]};commit('Вывод скрыт');}
    if(action==='investigation-mark'&&state.entries[value]){state.entries[value].investigationNote=mark;commit('Трата отмечена');}
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='investigation-saving')$('#investigation-estimate').textContent='За 4 недели · '+money(Math.max(0,Number(e.target.value)||0)*4);
  });
  return {enabled,page,card};
})();

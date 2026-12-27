const recurring = (() => {
  const title='Подписки и регулярные платежи';
  const labels={monthly:'Раз в месяц',weekly:'Раз в неделю',yearly:'Раз в год'};
  const plans=()=>state.recurringPayments??[];
  const shift=(key,days)=>new Date(Date.parse(key)+days*DAY_MS).toISOString().slice(0,10);
  const pretty=key=>caseDate.format(new Date(key));
  const monthDate=(key,months,day)=>{
    const d=new Date(key);
    const first=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+months,1));
    const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    first.setUTCDate(Math.min(day,last));
    return first.toISOString().slice(0,10);
  };
  const next=(p,key)=>p.frequency==='weekly'?shift(key,7):monthDate(key,p.frequency==='yearly'?12:1,p.day);
  const reminderDate=p=>shift(p.due,-p.lead);
  function debtDates(debt,today){
    const r=debt.reminder;
    if(debt.type!=='credit')return r.date?[r.date]:[];
    const first=today.slice(0,7)+'-01';
    const day=r.day==='last'?31:Number(r.day);
    if(!(day>=1&&day<=31))return [];
    const current=monthDate(first,0,day);
    return current>=today?[current]:[monthDate(first,1,day)];
  }
  function page(){
    const today=currentDateTime().date, end=monthDate(today,1,1);
    const spending=new Map();
    for(const p of plans()){
      for(let due=p.due;due<end;due=next(p,due)){
        spending.set(p.account,(spending.get(p.account)??0)+p.amount);
      }
    }
    const upcoming=plans().map((p,i)=>({due:p.due,html:
      '<div class="payment-item"><strong>'+escape(p.name)+' · '+money(p.amount)+'</strong><p>'+pretty(p.due)+(p.due<today?' · Просрочено':'')+' · '+accountLabel(p.account)+'</p>'+
      '<small>'+labels[p.frequency]+(p.remind?' · Напоминание '+pretty(reminderDate(p))+' в '+escape(p.time):'')+'</small><div class="payment-actions">'+button('Отметить оплачено','pay-plan:'+i,'primary')+button('Изменить','edit-plan:'+i,'quiet')+'</div></div>'}));
    (state.debts??[]).forEach((debt,i)=>{
      const r=debt.reminder;
      if(!r?.enabled||debtBalance(i)<=0)return;
      let dates=debtDates(debt,today);
      if(debt.type==='credit'){
        const month=dates[0]?.slice(0,7);
        if((state.debtMoves??[]).some(m=>m.debt===i&&m.action==='pay'&&dateKey(m.week,m.day).slice(0,7)===month)){
          dates=dates.map(key=>monthDate(key,1,r.day==='last'?31:Number(r.day)));
        }
      }
      for(const due of dates)upcoming.push({due,html:'<div class="payment-item"><strong>'+escape(debt.name)+' · '+debtTypes[debt.type]+'</strong><p>'+
        pretty(due)+' в '+escape(r.time)+(due<today?' · Просрочено':'')+'</p><small>Остаток долга · '+money(debtBalance(i))+'</small><div><a class="quiet" href="#budget/debts">К кредитам и долгам →</a></div></div>'});
    });
    const accountsSummary=[...spending].map(([i,amount])=>'<div class="row"><span>'+accountLabel(i)+'</span><strong>'+money(amount)+'</strong></div>').join('');
    const paid=state.entries.filter(e=>e.recurringPayment).sort(byNewest).map(e=>'<div class="row"><div><strong>'+escape(e.note)+'</strong><small>'+pretty(dateKey(e.week,e.day))+' · '+accountLabel(e.account)+'</small></div><strong>'+money(e.amount)+'</strong></div>').join('');
    return '<div class="intro"><div><a class="quiet" href="#budget">← Бюджет</a><h1>'+title+'</h1></div>'+button('+ Новый платёж','new-plan','primary')+'</div><div class="page-sections">'+
      panel('До конца месяца · '+money([...spending.values()].reduce((a,b)=>a+b,0)),(accountsSummary||'<p class="muted">Запланированных списаний нет.</p>')+'<p class="muted spaced">Включены просроченные регулярные платежи. Остатки по кредитам и долгам показаны отдельно.</p>')+
      panel('Ближайшие платежи',upcoming.sort((a,b)=>a.due.localeCompare(b.due)).map(item=>item.html).join('')||'<p class="muted">Ближайших платежей нет.</p>')+
      panel('История оплат',paid||'<p class="muted">Подтверждённых оплат пока нет.</p>')+'</div>';
  }
  function editor(i=null,source=null){
    const p=plans()[i],today=currentDateTime().date;
    const sourceDay=source?Number(dateKey(source.week,source.day).slice(-2)):null;
    let suggested=today;
    if(source){
      const recorded=dateKey(source.week,source.day);
      suggested=monthDate(recorded,1,sourceDay);
      while(suggested<today)suggested=monthDate(suggested,1,sourceDay);
    }
    open(p?'Изменить платёж':'Новый регулярный платёж','<form class="form">'+
      field('title','Название','<input NAME required maxlength="70" value="'+escape(p?.name||(source&&(source.note?.trim()||categories[source.cat]).slice(0,70))||'')+'">')+
      amountField('Плановая сумма, ₽',p??source)+
      accountChoices('account','Счёт оплаты',p?.account??source?.account??state.last)+
      field('cat','Категория расхода','<select NAME>'+categoryOptions(p?.cat??source?.cat??categoryIndices()[0])+'</select>')+
      field('frequency','Повторять','<select NAME>'+Object.entries(labels).map(([id,label])=>'<option value="'+id+'" '+(id===p?.frequency?'selected':'')+'>'+label+'</option>').join('')+'</select>')+
      field('due','Следующая дата списания','<input NAME required type="date" min="1900-01-01" max="9999-12-31" value="'+(p?.due??suggested)+'">')+
      '<label><input name="remind" type="checkbox" '+(p?.remind?'checked':'')+'> Напомнить об оплате</label>'+
      field('lead','За сколько дней (0 — в день оплаты)','<input NAME required type="number" min="0" max="30" value="'+(p?.lead??1)+'">')+
      field('time','Время напоминания','<input NAME required type="time" value="'+(p?.time??'18:00')+'">')+
      submit('Сохранить')+(p?button('Удалить расписание','delete-plan:'+i,'outline danger'):'')+'</form>',(data,form)=>{
        const name=data.get('title').trim();
        if(!name){form.elements.title.setCustomValidity('Введи название платежа.');form.elements.title.reportValidity();return;}
        const due=data.get('due'),frequency=data.get('frequency');
        const plan={...p,id:p?.id??crypto.randomUUID(),name,due,frequency,
          day:p?.due===due&&p.frequency===frequency?p.day:source&&due===suggested&&frequency==='monthly'?sourceDay:Number(due.slice(-2)),
          amount:Number(data.get('amount')),account:Number(data.get('account')),cat:Number(data.get('cat')),
          remind:data.has('remind'),lead:Number(data.get('lead')),time:data.get('time')};
        if(source){
          if(!state.entries.includes(source)||source.recurringPlanId)return;
          source.recurringPayment=true;
          source.recurringPlanId=plan.id;
        }
        saveEntry(state.recurringPayments??=[],i,plan);
        commit('Расписание сохранено');
      });
    $('#modal [name="title"]').oninput=e=>e.target.setCustomValidity('');
  }
  function pay(i){
    const p=plans()[i];
    if(!p)return;
    const today=currentDateTime().date;
    const planId=p.id??crypto.randomUUID();
    open('Подтвердить оплату','<form class="form"><p>'+escape(p.name)+' · по плану '+pretty(p.due)+'</p>'+
      amountField('Фактическая сумма, ₽',p)+
      field('date','Дата оплаты','<input NAME type="date" required max="'+today+'" value="'+today+'">')+
      accountChoices('account','Счёт списания',accountVisible(p.account)?p.account:accountIndices()[0])+
      field('cat','Категория расхода','<select NAME>'+categoryOptions(categoryVisible(p.cat)?p.cat:categoryIndices()[0])+'</select>')+
      submit('Записать расход')+'</form>',data=>{
        if(plans()[i]!==p)return;
        const timing=calendarPosition(data.get('date'));
        freezeExistingArchives();
        saveEntry(state.entries,null,{...timing,time:currentDateTime().time,order:nextOperationOrder(),
          cat:Number(data.get('cat')),account:Number(data.get('account')),amount:Number(data.get('amount')),
          note:p.name,recurringPayment:true,recurringPlanId:planId});
        updateEarlierReports([timing.week]);
        plans()[i]={...p,id:planId,due:next(p,p.due)};
        commit('Оплата записана');
      });
  }
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-action]')?.dataset.action;
    if(!action)return;
    const [key,id]=action.split(':'),i=Number(id);
    if(key==='new-plan')editor();
    if(key==='repeat-expense'){
      const source=state.entries[i];
      if(source&&!source.transferFee&&!source.recurringPayment)editor(null,source);
    }
    if(key==='edit-plan')editor(i);
    if(key==='pay-plan')pay(i);
    if(key==='delete-plan'&&plans()[i])open('Удалить расписание?','<p>Записанные оплаты сохранятся в истории.</p><form class="form">'+submit('Удалить расписание')+'</form>',()=>{
      plans().splice(i,1);
      commit('Расписание удалено');
    });
  });
  function nativeReminders(){
    return plans().filter(p=>p.remind).map(p=>({name:p.name,type:'recurring',enabled:true,date:reminderDate(p),time:p.time,remaining:p.amount}));
  }
  function checkReminder(){
    if(window.NativeReminders||document.hidden)return;
    const now=currentDateTime();
    const due=plans().find(p=>p.remind&&reminderDate(p)<=now.date&&p.due>=now.date&&(reminderDate(p)<now.date||p.time<=now.time)&&p.notified!==p.due);
    if(!due)return;
    due.notified=due.due;
    save();
    flash('Предстоит платёж · '+due.name+' · '+money(due.amount));
  }
  document.addEventListener('DOMContentLoaded',checkReminder);
  window.addEventListener('focus',checkReminder);
  setInterval(checkReminder,60000);
  function valid(list,validAccount,validCategory){
    if(list===undefined)return true;
    return Array.isArray(list)&&list.every(p=>p&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=70&&
      Object.hasOwn(labels,p.frequency)&&typeof p.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.due)&&
      p.due>='1900-01-01'&&p.due<='9999-12-31'&&Number.isFinite(Date.parse(p.due))&&
      Number.isInteger(p.day)&&p.day>=1&&p.day<=31&&Number.isFinite(p.amount)&&p.amount>0&&
      validAccount(p.account)&&validCategory(p.cat)&&typeof p.remind==='boolean'&&
      Number.isInteger(p.lead)&&p.lead>=0&&p.lead<=30&&typeof p.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time));
  }
  function operationControl(entry,index){
    const planIndex=entry.recurringPlanId?plans().findIndex(p=>p.id===entry.recurringPlanId):-1;
    const label=planIndex>=0?'Изменить расписание':entry.recurringPayment?'Открыть регулярные платежи':'Сделать платёж регулярным';
    if(planIndex<0&&entry.recurringPayment){
      return '<a class="quiet repeat-payment" href="#budget/recurring" aria-label="'+label+'" title="'+label+'">↻</a>';
    }
    const action=planIndex>=0?'edit-plan:'+planIndex:'repeat-expense:'+index;
    return '<button type="button" class="quiet repeat-payment" data-action="'+action+'" aria-label="'+label+'" title="'+label+'">↻</button>';
  }
  function projectedBefore(end){
    const projected=[];
    for(const plan of plans()){
      for(let due=plan.due;due<end;due=next(plan,due))projected.push(plan);
    }
    return projected;
  }
  return {page,nativeReminders,valid,operationControl,projectedBefore};
})();

function reminderSettings(){
 const p=state.reminders ?? {},reports=reminderReportSchedules(),weekdays=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'],labels={daily:'Сколько потрачено за день',monthly:'Сколько потрачено за месяц',balance:'Остаток общего баланса'};
 const itemsFor=key=>Object.entries(labels).map(([item,label])=>'<label><input name="reportItem_'+key+'" type="checkbox" value="'+item+'"'+(reports[key].items.includes(item)?' checked':'')+'> '+label+'</label>').join('');
 const accountsFor=key=>'<fieldset class="digest-account-list" data-report-accounts="'+key+'"'+(reports[key].items.includes('balance')?'':' hidden')+'><legend>Счета для общего баланса</legend>'+accountIndices().map(i=>'<label><input name="reportAccount_'+key+'" type="checkbox" value="'+i+'"'+((reports[key].accounts??accountIndices()).includes(i)?' checked':'')+'> '+accountLabel(i)+'</label>').join('')+'</fieldset>';
 const dayOptions=weekdays.map((name,i)=>'<option value="'+i+'"'+(Number(reports.weekly.day)===i?' selected':'')+'>'+name+'</option>').join('');
 const monthOptions=[...Array.from({length:28},(_,i)=>'<option value="'+(i+1)+'"'+(Number(reports.monthly.day)===i+1?' selected':'')+'>'+(i+1)+'-го числа</option>'),'<option value="last"'+(reports.monthly.day==='last'?' selected':'')+'>В последний день месяца</option>'].join('');
 const reportCards=[['daily','Каждый день','<label class="field">Время<input name="reportTime_daily" type="time" value="'+escape(reports.daily.time)+'" required></label>'],['weekly','Раз в неделю','<label class="field">День недели<select name="reportDay_weekly">'+dayOptions+'</select></label><label class="field">Время<input name="reportTime_weekly" type="time" value="'+escape(reports.weekly.time)+'" required></label>'],['monthly','Раз в месяц','<label class="field">День месяца<select name="reportDay_monthly">'+monthOptions+'</select></label><label class="field">Время<input name="reportTime_monthly" type="time" value="'+escape(reports.monthly.time)+'" required></label>']].map(([key,title,when])=>'<fieldset class="digest-item"><legend>'+title+'</legend><label><input name="reportEnabled_'+key+'" type="checkbox" '+(reports[key].enabled?'checked':'')+'> Включить уведомление</label><div class="digest-metrics">'+itemsFor(key)+'</div>'+accountsFor(key)+'<div class="notification-digest-fields">'+when+'</div></fieldset>').join('');
 return '<form id="reminder-settings" class="form"><label><input name="noon" type="checkbox" '+(p.noon?'checked':'')+'> Напоминать в 12:00</label><label><input name="evening" type="checkbox" '+(p.evening?'checked':'')+'> Вечернее напоминание</label><label class="field">Время вечером<input name="time" type="time" value="'+escape(p.time ?? '21:00')+'" required></label><label><input name="sunday" type="checkbox" '+(p.sunday?'checked':'')+'> Итоги недели в воскресенье в 18:00</label><p class="muted">Дело закрывается автоматически в воскресенье в 23:50 по Москве.</p><section class="notification-digest"><h3>Финансовые уведомления</h3><p class="muted">В ежедневном, еженедельном и ежемесячном уведомлении можно отдельно выбрать показатели.</p>'+reportCards+'</section><div class="actions"><button type="button" class="outline" data-action="test-reminder">Тестовое уведомление</button><button class="primary">Сохранить</button></div><p class="muted">Время уведомлений — по часовому поясу телефона. Android может задерживать напоминания в режиме энергосбережения.</p></form>';
}
function reminderReportSchedules(){
 const existing=state.reminders?.digestReports;
 if(existing)return existing;
 const defaults={daily:{enabled:false,time:'21:00',items:['daily'],accounts:accountIndices()},weekly:{enabled:false,day:6,time:'18:00',items:['balance'],accounts:accountIndices()},monthly:{enabled:false,day:'last',time:'18:00',items:['monthly'],accounts:accountIndices()}};
 const old=state.reminders?.digest;
 if(old){const target=old.day==='daily'?'daily':'weekly';defaults[target]={enabled:Boolean(old.enabled),day:old.day??6,time:old.time??'18:00',items:old.items??[]};}
 const oldSchedules=state.reminders?.digestSchedules;
 if(oldSchedules)for(const item of ['balance','daily','monthly']){const schedule=oldSchedules[item];if(!schedule?.enabled)continue;const target=schedule.day==='daily'?'daily':'weekly';defaults[target].enabled=true;defaults[target].day=schedule.day;defaults[target].time=schedule.time;defaults[target].items=[...new Set([...defaults[target].items,item])];}
 return defaults;
}
function reminderDigestPayload(){
 const daily={};
 for(const entry of state.entries){const key=dateKey(entry.week,entry.day);daily[key]=(daily[key]??0)+entry.amount;}
 const accountBalances=accountIndices().map(index=>({index,balance:balances()[index]}));
 const debtReminders=(state.debts??[]).map((debt,index)=>({index,name:debt.name,type:debt.type,remaining:debtBalance(index),...(debt.reminder??{})}));
 return JSON.stringify({accountBalances,daily,reports:reminderReportSchedules(),debtReminders:[...debtReminders,...recurring.nativeReminders()]});
}
function syncReminderDigest(){
 if(window.NativeReminders?.setDigest)window.NativeReminders.setDigest(reminderDigestPayload());
}
function archiveWeeklyCase(automatic){
 const week=state.week;
 if(state.closedCaseWeek===week)return;
 const marked=eligibleSuspects(state.version?.week===week?state.version.cats??state.version.cat:[]);
 const beforeCutoff=e=>e.day!==6||!e.time||e.time<'23:50';
 const entries=structuredClone(state.entries.filter(e=>e.week>=state.start&&e.week<=week&&(!automatic||e.week!==week||beforeCutoff(e))));
 const list=ranks(entries.filter(e=>e.week===week));
 const leaders=list.filter(e=>e.total===list[0]?.total);
 const caught=!leaders.some(e=>e.i===state.unknownSuspect)&&leaders.some(e=>marked.includes(e.i));
 const record={week,list,leaders,version:marked,result:marked.length&&leaders.length?caught:null};
 const item={number:state.number,start:state.start,categoryCount:categories.length,culprit:caseAssessment(ranks(entries)).leaders[0]??null,
   finalSuspects:marked,entries,total:sum(entries),links:structuredClone(state.links),reports:[...state.history,record],autoClosed:automatic,cityOutcome:caught};
 state.archive.push(item);
 state.closedCaseWeek=week;
 career.decision(record,item);
}
function applyAutoClose(){
 const now=investigationClock();
 const current=calendarPosition(now.date);
 if(current.week<state.week)return false;
 const rolled=current.week>state.week;
 const deadline=current.day===6&&now.time>='23:50';
 let changed=false;
 if(rolled){
   if(state.closedCaseWeek!==state.week)archiveWeeklyCase(true);
   state.week=current.week;state.start=current.week;state.number++;
   state.history=[];state.version=null;state.links=[];
   changed=true;
 }
 if(deadline&&state.closedCaseWeek!==state.week){archiveWeeklyCase(true);changed=true;}
 if(changed)save();
 return changed;
}
document.addEventListener('submit',event=>{
 if(event.target.id!=='reminder-settings')return;
 event.preventDefault();
 const data=new FormData(event.target);
 const digestReports={daily:{enabled:data.has('reportEnabled_daily'),time:data.get('reportTime_daily'),items:data.getAll('reportItem_daily'),accounts:data.getAll('reportAccount_daily').map(Number)},weekly:{enabled:data.has('reportEnabled_weekly'),day:Number(data.get('reportDay_weekly')),time:data.get('reportTime_weekly'),items:data.getAll('reportItem_weekly'),accounts:data.getAll('reportAccount_weekly').map(Number)},monthly:{enabled:data.has('reportEnabled_monthly'),day:data.get('reportDay_monthly'),time:data.get('reportTime_monthly'),items:data.getAll('reportItem_monthly'),accounts:data.getAll('reportAccount_monthly').map(Number)}};
 if(Object.entries(digestReports).some(([key,report])=>report.enabled&&(!report.items.length||report.items.includes('balance')&&!report.accounts.length))){flash('Выбери показатели и хотя бы один счёт для баланса');return;}
 state.reminders={noon:data.has('noon'),evening:data.has('evening'),sunday:data.has('sunday'),time:data.get('time'),digestReports};
 save();
 const p=state.reminders,[hour,minute]=p.time.split(':').map(Number);
 window.NativeReminders?.configure(p.noon,p.evening,p.sunday,hour,minute,reminderDigestPayload());
 flash('Настройки уведомлений сохранены');
});
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-action="test-reminder"]'))return;
 if(window.NativeReminders)window.NativeReminders.test();
 else flash('Тестовое уведомление доступно в Android-приложении');
});
document.addEventListener('change',event=>{
 if(!event.target.matches('input[name^="reportItem_"]'))return;
 const key=event.target.name.slice('reportItem_'.length),accounts=$('[data-report-accounts="'+key+'"]');
 if(accounts)accounts.hidden=!$('#reminder-settings input[name="reportItem_'+key+'"][value="balance"]').checked;
});
document.addEventListener('DOMContentLoaded',()=>{applyAutoClose();syncReminderDigest();render();});
window.addEventListener('focus',()=>{applyAutoClose();if(state.career.last!==currentDateTime().date)save();else syncReminderDigest();render();});

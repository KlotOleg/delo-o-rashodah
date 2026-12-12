function reminderSettings(){
 const p=state.reminders ?? {};
 return '<form id="reminder-settings" class="form"><label><input name="noon" type="checkbox" '+(p.noon?'checked':'')+'> Напоминать в 12:00</label><label><input name="evening" type="checkbox" '+(p.evening?'checked':'')+'> Вечернее напоминание</label><label class="field">Время вечером<input name="time" type="time" value="'+escape(p.time ?? '21:00')+'" required></label><label><input name="sunday" type="checkbox" '+(p.sunday?'checked':'')+'> Итоги недели в воскресенье в 18:00</label><label><input name="autoClose" type="checkbox" '+(p.autoClose?'checked':'')+'> Автоматически закрывать дело в понедельник в 00:00</label><p class="muted">Автозакрытие выполняется при следующем открытии приложения после полуночи. Виновный определяется по расходам за всё дело.</p><div class="actions"><button type="button" class="outline" data-action="test-reminder">Тестовое уведомление</button><button class="primary">Сохранить</button></div><p class="muted">Время уведомлений — по часовому поясу телефона. Android может задерживать напоминания в режиме энергосбережения.</p></form>';
}
function applyAutoClose(){
 if(!state.reminders?.autoClose)return;
 const current=calendarPosition(currentDateTime().date).week;
 if(current<=state.week)return;
 const ended=current-1;
 const entries=state.entries.filter(e=>e.week>=state.start && e.week<=ended);
 const totals=ranks(entries);
 const report=reportData(state.week);
 state.archive.push({number:state.number,start:state.start,categoryCount:categories.length,culprit:caseAssessment(totals).leaders[0] ?? null,entries,total:sum(entries),links:state.links,reports:[...state.history,report],autoClosed:true});
 state.week=current;state.start=current;state.number++;state.history=[];state.version=null;state.links=[];
 save();
}
document.addEventListener('submit',event=>{
 if(event.target.id!=='reminder-settings')return;
 event.preventDefault();
 const data=new FormData(event.target);
 state.reminders={noon:data.has('noon'),evening:data.has('evening'),sunday:data.has('sunday'),autoClose:data.has('autoClose'),time:data.get('time')};
 save();
 const p=state.reminders,[hour,minute]=p.time.split(':').map(Number);
 window.NativeReminders?.configure(p.noon,p.evening,p.sunday,hour,minute);
 flash('Настройки уведомлений сохранены');
});
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-action="test-reminder"]'))return;
 if(window.NativeReminders)window.NativeReminders.test();
 else flash('Тестовое уведомление доступно в Android-приложении');
});
document.addEventListener('DOMContentLoaded',()=>{applyAutoClose();render();});
window.addEventListener('focus',()=>{applyAutoClose();render();});

const noteClock=new Intl.DateTimeFormat('ru-RU',{
  dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Moscow'
});
const noteTimestamp=value=>noteClock.format(new Date(value));

function notesPage() {
  const notes=(state.notes ?? []).map((note,i)=>({...note,i})).sort((a,b)=>b.updated.localeCompare(a.updated));
  return '<div class="intro"><div><h1>Заметки</h1></div><div class="actions">'+button('+ Список','new-checklist')+button('+ Заметка','new-note','primary')+'</div></div>'+
    (notes.length?'<div class="notes-grid">'+notes.map(note=>{
      const checked=note.tasks.filter(task=>task.done).length;
      const complete=note.tasks.length>0 && checked===note.tasks.length;
      const progress=note.type==='checklist'?'<p class="note-progress'+(complete?' complete':'')+'">'+
        (complete?'Выполнено · ':'')+checked+' из '+note.tasks.length+'</p>':'';
      const tasks=note.type==='checklist'?'<div class="note-tasks">'+note.tasks.map((task,i)=>
        '<label class="note-task"><input type="checkbox" data-note-index="'+note.i+'" data-task-index="'+i+'"'+(task.done?' checked':'')+'><span>'+escape(task.text)+'</span></label>').join('')+'</div>':'';
      return '<article class="panel note-card"><div class="section-head"><h2>'+escape(note.title)+'</h2>'+'<div class="note-actions">'+button('Редактировать','edit-note:'+note.i,'quiet')+button('Удалить','delete-note:'+note.i,'quiet danger')+'</div></div><div class="panel-body">'+progress+
        (note.body?'<p class="note-body">'+escape(note.body)+'</p>':'')+tasks+
        '<div class="note-dates"><small>Создано '+noteTimestamp(note.created)+'</small><small>Изменено '+noteTimestamp(note.updated)+'</small></div></div></article>';
    }).join('')+'</div>':panel('Пока нет записей','<p>Здесь появятся твои заметки, списки покупок и задачи.</p>'));
}

(() => {
  function taskRow(task=null) {
    return '<div class="task-edit-row" data-completed="'+Boolean(task?.done)+'"><input name="task" type="text" aria-label="Пункт списка" maxlength="160" placeholder="Например, купить кофе" value="'+
      escape(task?.text ?? '')+'"><button class="x" type="button" data-remove-task aria-label="Убрать пункт">×</button></div>';
  }

  function editNote(type,index=null) {
    const original=state.notes?.[index];
    const taskFields=type==='checklist'?'<div class="task-editor"><strong>Пункты списка</strong><div id="task-rows">'+
      (original?.tasks.length?original.tasks.map(taskRow).join(''):taskRow())+'</div><button class="quiet" type="button" id="add-task">+ Добавить пункт</button></div>':'';
    const title=original?(type==='checklist'?'Редактировать список':'Редактировать заметку'):(type==='checklist'?'Новый список':'Новая заметка');
    const name=field('title','Название','<input NAME required maxlength="80" autofocus value="'+escape(original?.title ?? '')+'">');
    const body=field('body',type==='checklist'?'Описание':'Текст заметки','<textarea NAME rows="5" maxlength="8000">'+escape(original?.body ?? '')+'</textarea>');
    open(title,'<form class="form">'+name+body+taskFields+submit('Сохранить')+'</form>',(data,form)=>{
      const title=data.get('title').trim();
      if(!title){
        form.elements.title.setCustomValidity('Введи название.');
        form.elements.title.reportValidity();
        return;
      }
      const tasks=[...form.querySelectorAll('.task-edit-row')].flatMap(row=>{
        const text=row.querySelector('input').value.trim();
        return text?[{text,done:row.dataset.completed==='true'}]:[];
      });
      const now=new Date().toISOString();
      const entry={type,title,body:data.get('body').trim(),tasks,created:original?.created ?? now,updated:now};
      saveEntry(state.notes ??= [],index,entry);
      commit(original?'Изменения сохранены':type==='checklist'?'Список создан':'Заметка создана');
    });
    const form=$('#modal form');
    form.elements.title.addEventListener('input',()=>form.elements.title.setCustomValidity(''));
    $('#add-task')?.addEventListener('click',()=>{
      $('#task-rows').insertAdjacentHTML('beforeend',taskRow());
      $('#task-rows').lastElementChild.querySelector('input').focus();
    });
    $('#task-rows')?.addEventListener('click',event=>{
      const button=event.target.closest('[data-remove-task]');
      if(!button)return;
      const row=button.closest('.task-edit-row'), neighbour=row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      (neighbour?.querySelector('input') ?? $('#add-task')).focus();
    });
  }

  function deleteNote(index) {
    const note=state.notes[index];
    const checklist=note.type==='checklist';
    open(checklist?'Удалить список?':'Удалить заметку?','<p>Будет удалена запись «'+escape(note.title)+'».</p><form class="form"><div class="actions"><button type="button" class="outline" data-action="dismiss" autofocus>Отмена</button><button type="submit" class="primary">Удалить</button></div></form>',()=>{
      state.notes.splice(index,1);
      commit(checklist?'Список удалён':'Заметка удалена');
    });
  }

  const symbols={'+':'+','-':'−','*':'×','/':'÷'};
  const keys=[
    ['C','C'],['Backspace','⌫'],['%','%'],['/','÷'],
    ['7','7'],['8','8'],['9','9'],['*','×'],
    ['4','4'],['5','5'],['6','6'],['-','−'],
    ['1','1'],['2','2'],['3','3'],['+','+'],
    ['sign','±'],['0','0'],['.',','],['=','=']
  ];
  const labels={C:'Очистить',Backspace:'Удалить последний символ','%':'Процент','/':'Разделить','*':'Умножить','-':'Вычесть','+':'Сложить',sign:'Сменить знак','.':'Десятичная запятая','=':'Равно'};

  function calculator() {
    let entry='0',base=null,operator=null,newEntry=false;
    const buttons=keys.map(([key,label])=>'<button type="button" data-calc-key="'+key+'" class="'+(key==='='?'primary':'outline')+'" aria-label="'+(labels[key] ?? label)+'">'+label+'</button>').join('');
    open('Калькулятор','<div class="calculator"><div class="calc-display"><small id="calc-expression" aria-hidden="true"></small><output id="calc-result" aria-live="polite">0</output></div><div class="calc-keys">'+buttons+'</div><div class="calc-actions"><button type="button" class="outline" data-calc-copy>Копировать сумму</button></div><p class="muted calc-copy-status" role="status" aria-live="polite"></p></div>');
    const root=$('.calculator'),display=$('#calc-result'),expression=$('#calc-expression');

    const showNumber=value=>Number.isFinite(value)?String(Number(value.toPrecision(12))):'Ошибка';
    function currentResult() {
      const current=Number(entry);
      switch(operator){
        case '+':return base+current;
        case '-':return base-current;
        case '*':return base*current;
        case '/':return base/current;
        default:return current;
      }
    }
    function clear() { entry='0';base=null;operator=null;newEntry=false; }
    function show() {
      display.textContent=entry.replace('.',',');
      expression.textContent=operator?showNumber(base).replace('.',',')+' '+symbols[operator]:'';
    }
    function handle(key) {
      if(key==='C'){clear();show();return;}
      if(entry==='Ошибка'){
        if(!/^[\d.]$/.test(key))return;
        clear();
      }
      if(/^\d$/.test(key)){
        if(newEntry || entry==='0')entry=key;
        else if(entry.replace(/[-.]/g,'').length<12)entry+=key;
        newEntry=false;
      }else if(key==='.'){
        if(newEntry)entry='0';
        if(!entry.includes('.') && !entry.includes('e'))entry+='.';
        newEntry=false;
      }else if(key==='Backspace'){
        if(!newEntry)entry=entry.length>1?entry.slice(0,-1):'0';
        if(entry==='-')entry='0';
      }else if(key==='sign'){
        if(newEntry && operator)entry='0';
        entry=entry.startsWith('-')?entry.slice(1):'-'+entry;
        newEntry=false;
      }else if(key==='%'){
        const percent=Number(entry)/100;
        entry=showNumber(operator==='+' || operator==='-'?base*percent:percent);
        newEntry=false;
      }else if(Object.hasOwn(symbols,key)){
        if(!newEntry && operator)entry=showNumber(currentResult());
        if(entry==='Ошибка'){base=null;operator=null;show();return;}
        base=Number(entry);operator=key;newEntry=true;
      }else if(key==='=' && operator){
        if(!newEntry)entry=showNumber(currentResult());
        base=null;operator=null;newEntry=true;
      }
      show();
    }
    root.addEventListener('click',event=>{
      if(event.target.closest('[data-calc-copy]')){
        const result=currentResult();
        if(!Number.isFinite(result)){root.querySelector('.calc-copy-status').textContent='Нельзя скопировать результат';return;}
        calculatedAmount=Number(showNumber(result));
        root.querySelector('.calc-copy-status').textContent='Сумма скопирована. В расходе или доходе нажми «Вставить сумму из калькулятора».';
        navigator.clipboard?.writeText(String(calculatedAmount)).catch(()=>{});
        return;
      }
      const key=event.target.closest('[data-calc-key]')?.dataset.calcKey;
      if(key)handle(key);
    });
    root.querySelector('button').focus();
    root.addEventListener('keydown',event=>{
      const map={Enter:'=',',':'.',Delete:'C',c:'C',C:'C'};
      const key=map[event.key] ?? event.key;
      if(!keys.some(([value])=>value===key) || event.ctrlKey || event.altKey || event.metaKey)return;
      event.preventDefault();
      handle(key);
    });
  }

  document.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-action]');
    if(!trigger)return;
    const [action,value]=trigger.dataset.action.split(':');
    if(action==='calculator')calculator();
    if(action==='new-note')editNote('note');
    if(action==='new-checklist')editNote('checklist');
    if(action==='edit-note')editNote(state.notes[Number(value)].type,Number(value));
    if(action==='delete-note')deleteNote(Number(value));
  });
  document.addEventListener('change',event=>{
    if(!event.target.matches('[data-note-index][data-task-index]'))return;
    const {noteIndex,taskIndex}=event.target.dataset;
    const note=state.notes[Number(noteIndex)];
    note.tasks[Number(taskIndex)].done=event.target.checked;
    note.updated=new Date().toISOString();
    save();render();
    document.querySelector('[data-note-index="'+noteIndex+'"][data-task-index="'+taskIndex+'"]')?.focus({preventScroll:true});
  });
})();

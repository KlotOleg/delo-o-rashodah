function settingsPage() {
  const active=profileStore.active();
  const themes=Object.entries(profileStore.themes).map(([id,label])=>
    '<button type="button" class="theme-choice" data-action="theme:'+id+'" aria-pressed="'+(active.theme===id)+'"><span class="theme-swatch theme-'+id+'" aria-hidden="true"></span><strong>'+label+'</strong></button>').join('');
  const profiles=profileStore.profiles().map(profile=>
    '<div class="row"><strong>'+escape(profile.name)+'</strong>'+(active.id===profile.id?'<small>Активный</small>':button('Переключиться','switch-profile:'+profile.id))+'</div>').join('');
  const backup='<div class="settings-actions">'+button('Экспортировать все данные','backup-export')+button('Импортировать копию','backup-import')+'</div><p class="muted spaced">Копия содержит данные всех профилей. Импорт добавляет профили к существующим.</p>';
  const reset='<p class="muted">Перед удалением можно сохранить резервную копию.</p><div class="settings-actions spaced">'+button('Очистить активный профиль','clear-profile','outline danger')+button('Стереть данные всех профилей','clear-all','outline danger')+'</div>';
  const section=(title,body)=>'<details class="panel settings-section"><summary><strong>'+title+'</strong><span>Показать</span></summary><div class="panel-body">'+body+'</div></details>';
  const notification=panel('Уведомления','<div class="settings-notification"><p class="muted">Расписание и показатели уведомлений</p>'+button('Настроить уведомления','notification-settings','primary')+'</div>');
  return '<div class="intro"><div><h1>Настройки</h1><p class="muted">Оформление, профили и данные · 0.2.2</p></div></div><div class="settings-list">'+notification+
    '<button type="button" class="panel section-head tab-order" data-action="tab-order" aria-haspopup="dialog"><span><strong>Порядок вкладок</strong><small>«Настройки» всегда на последнем месте</small></span><span aria-hidden="true">⇅</span></button>'+
    section('Досье детектива',career.settings())+
    section('Оформление','<div class="theme-options">'+themes+'</div>')+
    section('Доска подозреваемых','<div class="form"><label><input id="board-sort-manual" type="checkbox" '+(state.boardSort?.manual?'checked':'')+'> Расставлять портреты вручную</label><label><input id="board-sort-enabled" type="checkbox" '+(state.boardSort?.enabled?'checked':'')+'> Сортировать портреты по сумме расходов</label><label class="field">Период сортировки<select id="board-sort-period"><option value="week" '+(state.boardSort?.period!=='case'?'selected':'')+'>За текущую неделю</option><option value="case" '+(state.boardSort?.period==='case'?'selected':'')+'>За всё дело</option></select></label><p class="muted">При ручной расстановке перетаскивайте портреты на доске. Сортировка по сумме показывает сначала наибольшие расходы.</p></div>')+
    section('Профили',profiles+'<div class="spaced">'+button('+ Новый профиль','new-profile','primary')+'</div>')+
    section('Резервная копия',backup)+section('Для теста','<div class="form"><label><input id="admin-mode" type="checkbox" '+(state.adminMode===true?'checked':'')+'> Режим админа</label><label id="investigation-admin" '+(state.adminMode?'':'hidden')+'><input id="investigation-enabled" type="checkbox" '+(investigation.enabled()?'checked':'')+'> Тайное расследование</label><label class="field">День расследования<select id="test-investigation-day"><option value="">По календарю</option>'+testWeekdays.map((day,i)=>'<option value="'+i+'" '+(state.testInvestigationDay===i?'selected':'')+'>'+day+'</option>').join('')+'</select></label><label class="field">Время расследования<input type="time" id="test-investigation-time" value="'+escape(state.testInvestigationTime??'12:00')+'"></label><p class="muted">Дата операций остаётся реальной. Воскресенье после 23:50 закроет текущее дело, а следующий понедельник откроет новое.</p></div>')+section('Удаление данных',reset)+'</div>';
}

(() => {
  document.addEventListener('change',event=>{
    if(event.target.id==='test-investigation-day'||event.target.id==='test-investigation-time'){
      const selected=$('#test-investigation-day').value;
      if(selected===''){
        delete state.testInvestigationDay;
        delete state.testInvestigationWeek;
      }else{
        if(state.testInvestigationDay!==Number(selected))state.testInvestigationWeek=state.week;
        state.testInvestigationDay=Number(selected);
      }
      state.testInvestigationTime=$('#test-investigation-time').value||'12:00';
      if(!applyAutoClose())save();
      return;
    }
    if(event.target.id==='admin-mode'){
      state.adminMode=event.target.checked;
      $('#investigation-admin').hidden=!state.adminMode;
      save();
      return;
    }
    if(event.target.id==='investigation-enabled'&&state.adminMode===true){
      state.investigationEnabled=event.target.checked;
      save();
      return;
    }
    if(['board-sort-enabled','board-sort-period','board-sort-manual'].includes(event.target.id)) {
      const manual=document.getElementById('board-sort-manual');
      const enabled=document.getElementById('board-sort-enabled');
      if(event.target===manual && manual.checked) enabled.checked=false;
      if(event.target===enabled && enabled.checked) manual.checked=false;
      state.boardSort={...state.boardSort,manual:manual.checked,enabled:enabled.checked,period:document.getElementById('board-sort-period').value};
      save();
    }
  });
  const isObject=value=>value!==null && typeof value==='object' && !Array.isArray(value);
  const number=Number.isFinite;
  const int=Number.isInteger;
  const text=value=>typeof value==='string';
  const list=(value,test)=>Array.isArray(value) && value.every(test);
  const optionalList=(value,test)=>value===undefined || list(value,test);
  const slot=(value,max)=>int(value) && value>=0 && value<max;
  const socialName=(value,max)=>text(value) && value.trim().length>0 && value.length<=max;

  function validData(data) {
    if(!isObject(data) || !int(data.week) || !int(data.start) || data.start>data.week || !int(data.number) || data.number<1) return false;
    if(!optionalList(data.customAccounts,account=>isObject(account) && socialName(account.name,46) && slot(account.art,accountArt.length) && number(account.opening)))return false;
    const validPortrait=id=>portraitChoices.any.includes(id);
    if(!optionalList(data.customSuspects,(suspect,i)=>isObject(suspect) && socialName(suspect.name,46) &&
      (validPortrait(suspect.portrait) || (suspect.portrait===unknownPortrait && data.unknownSuspect===defaultCategories.length+i))))return false;
    const validOverrides=(value,count,validArt)=>value===undefined || isObject(value) && Object.entries(value).every(([i,record])=>
      /^\d+$/.test(i) && slot(Number(i),count) && isObject(record) && socialName(record.name,46) && validArt(record));
    if(!validOverrides(data.accountOverrides,defaultAccounts.length,record=>slot(record.art,accountArt.length)) ||
       !validOverrides(data.suspectOverrides,defaultCategories.length,record=>validPortrait(record.portrait)))return false;
    const accountCount=defaultAccounts.length+(data.customAccounts?.length ?? 0), categoryCount=defaultCategories.length+(data.customSuspects?.length ?? 0);
    if(!optionalList(data.hiddenAccounts,i=>slot(i,defaultAccounts.length)) || data.hiddenAccounts?.length>=accountCount)return false;
    if(data.accountOverrides && !Object.values(data.accountOverrides).every(account=>(account.opening===undefined || number(account.opening)) && (account.type===undefined || slot(account.type,accountTypes.length))))return false;
    const validAccount=value=>slot(value,accountCount), validCategory=value=>slot(value,categoryCount);
    if(!optionalList(data.deletedSuspects,validCategory) || (data.unknownSuspect!==undefined && (!validCategory(data.unknownSuspect) || (data.deletedSuspects ?? []).includes(data.unknownSuspect))))return false;
    const time=value=>value===undefined || value==='' || text(value) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
    const timed=entry=>isObject(entry) && int(entry.week) && slot(entry.day,7) && number(entry.amount) && time(entry.time) && (entry.order===undefined || int(entry.order));
    const expense=entry=>timed(entry) && validCategory(entry.cat) && validAccount(entry.account) && (entry.note===undefined || text(entry.note));
    const balanceEntry=entry=>timed(entry) && validAccount(entry.account) && (entry.note===undefined || text(entry.note));
    const link=entry=>isObject(entry) && validCategory(entry.a) && validCategory(entry.b) && (entry.note===undefined || text(entry.note));
    const rank=entry=>isObject(entry) && validCategory(entry.i) && number(entry.total);
    const version=value=>value===null || validCategory(value) || list(value,validCategory);
    const report=entry=>isObject(entry) && int(entry.week) && list(entry.list,rank) && list(entry.leaders,rank) && version(entry.version) && [true,false,null].includes(entry.result);
    const noteDate=value=>text(value) && number(Date.parse(value));
    const note=entry=>isObject(entry) && socialName(entry.title,80) && ['note','checklist'].includes(entry.type) &&
      text(entry.body) && noteDate(entry.created) && noteDate(entry.updated) &&
      list(entry.tasks,task=>isObject(task) && socialName(task.text,160) && typeof task.done==='boolean');
    return recurring.valid(data.recurringPayments,validAccount,validCategory) && career.valid(data.career) && validAccount(data.last) && optionalList(data.notes,note) &&
      (data.version===null || isObject(data.version) && int(data.version.week) && version(data.version.cats ?? data.version.cat)) &&
      list(data.links,link) && list(data.history,report) && list(data.entries,expense) &&
      list(data.transfers,entry=>timed(entry) && validAccount(entry.from) && validAccount(entry.to) && (entry.fee===undefined || number(entry.fee))) &&
      optionalList(data.income,balanceEntry) && optionalList(data.accountAdjustments,balanceEntry) &&
      optionalList(data.debts,entry=>isObject(entry) && Object.hasOwn(debtTypes,entry.type) && socialName(entry.name,70)) &&
      optionalList(data.debtMoves,entry=>timed(entry) && slot(entry.debt,data.debts?.length ?? 0) &&
        ['open','pay'].includes(entry.action) && (entry.account===null || validAccount(entry.account))) &&
      list(data.archive,item=>isObject(item) && int(item.number) && (item.culprit===null || validCategory(item.culprit)) && number(item.total) && optionalList(item.finalSuspects,validCategory) &&
        (item.start===undefined || int(item.start)) && (item.categoryCount===undefined || int(item.categoryCount) && item.categoryCount>=0 && item.categoryCount<=categoryCount) &&
        list(item.links,link) && item.reports?.length>0 && list(item.reports,report) && optionalList(item.entries,expense));
  }

  async function downloadBackup() {
    try {
      save();
      const saved=await saveExportFile(JSON.stringify(profileStore.backup(),null,2),'application/json','delo-o-rashodah-rezervnaya-kopiya.json');
      if(saved)career.backup();
      flash(saved?'Резервная копия сохранена':'Сохранение отменено');
    }catch(error){
      console.error(error);
      flash('Не удалось сохранить резервную копию');
    }
  }

  function importBackup() {
    open('Импортировать копию','<p>Профили из копии будут добавлены к существующим.</p><form class="form">'+field('file','Файл резервной копии','<input NAME type="file" accept=".json,application/json" required>')+'<p class="muted" id="import-status" role="status"></p>'+submit('Импортировать')+'</form>',async data=>{
      const status=$('#import-status');
      try {
        const payload=JSON.parse(await data.get('file').text());
        if(payload?.format!=='expense-case-backup' || payload.version!==1 || !Array.isArray(payload.profiles) || !payload.profiles.length ||
          !payload.profiles.every(profile=>isObject(profile) && socialName(profile.name,64) && Object.hasOwn(profileStore.themes,profile.theme) && validData(profile.data))){
          status.textContent='Выбери JSON-копию, созданную в настройках приложения.';
          return;
        }
        const used=new Set(profileStore.profiles().map(profile=>profile.name.toLocaleLowerCase('ru')));
        const incoming=payload.profiles.map(profile=>{
          let name=profile.name;
          for(let i=2;used.has(name.toLocaleLowerCase('ru'));i++)name=profile.name.slice(0,59)+' ('+i+')';
          used.add(name.toLocaleLowerCase('ru'));
          return {...profile,name};
        });
        profileStore.addProfiles(incoming);
        location.reload();
      } catch(error) {
        status.textContent=error instanceof SyntaxError?'Не удалось прочитать файл JSON.':'Импорт не удался. Проверь доступное место в браузере.';
      }
    });
  }

  function newProfile() {
    const draft={name:'',selected:defaultCategories.map((_,i)=>i),accounts:defaultAccounts.map((account,i)=>({name:account.name,art:account.art,type:[0,0,1,2][i],opening:'0'}))};
    function chooseSuspects() {
      const cards=defaultCategories.map((name,i)=>'<label class="version-card"><input type="checkbox" name="suspects" value="'+i+'"'+(draft.selected.includes(i)?' checked':'')+'><span>'+portraitImage(i)+'<strong>'+escape(name)+'</strong></span></label>').join('');
      open('Новый пользователь · подозреваемые','<p>Шаг 1 из 2. Выбери портреты для нового дела. Категорию «Неизвестный» приложение добавит отдельно для переноса расходов.</p><form class="form">'+field('name','Имя пользователя','<input NAME required maxlength="46" value="'+escape(draft.name)+'" autofocus>')+'<div class="wizard-suspect-board"><div class="version-grid compact-suspects" role="group" aria-label="Начальные подозреваемые">'+cards+'</div></div><div class="actions"><button type="button" class="outline" data-action="dismiss">Отмена</button><button type="submit" class="primary">Далее к счетам</button></div></form>',(data,form)=>{
        const name=data.get('name').trim();
        if(!name || profileStore.profiles().some(profile=>profile.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))){
          form.elements.name.setCustomValidity(name?'Профиль с таким именем уже есть.':'Введи имя пользователя.');
          form.elements.name.reportValidity();
          return;
        }
        draft.name=name;
        draft.selected=data.getAll('suspects').map(Number);
        chooseAccounts();
      });
      $('#modal form').elements.name.addEventListener('input',event=>event.target.setCustomValidity(''));
    }
    function chooseAccounts() {
      const rows=draft.accounts.map((account,i)=>{
        const types=accountTypes.map((type,n)=>'<option value="'+n+'"'+(Number(account.type)===n?' selected':'')+'>'+escape(type.name)+'</option>').join('');
        const icons=accountArt.map((name,n)=>'<option value="'+n+'"'+(Number(account.art)===n?' selected':'')+'>'+escape(name)+'</option>').join('');
        return '<section class="wizard-account" data-wizard-account><div class="row"><strong>Счёт '+(i+1)+'</strong><button type="button" class="quiet" data-wizard-remove="'+i+'">Убрать</button></div><label class="field">Название<input name="accountName" maxlength="46" required value="'+escape(account.name)+'"></label><div class="wizard-account-fields"><label class="field">Тип<select name="accountType">'+types+'</select></label><label class="field">Иконка<select name="accountArt">'+icons+'</select></label></div><label class="field">Начальный остаток, ₽<input name="accountOpening" type="number" step="0.01" min="-999999999" max="999999999" required value="'+escape(account.opening)+'"></label></section>';
      }).join('');
      open('Новый пользователь · счета','<p>Шаг 2 из 2. Настрой счета: измени название, тип, иконку и начальный остаток или убери ненужные.</p><form class="form"><div class="wizard-accounts">'+rows+'</div><button type="button" class="outline" id="wizard-add-account">+ Добавить счёт</button><p class="muted" id="wizard-account-status" role="status"></p><div class="actions"><button type="button" class="outline" id="wizard-back">Назад</button><button type="submit" class="primary">Создать пользователя</button></div></form>',(data,form)=>{
        collect(form);
        const status=$('#wizard-account-status');
        if(!draft.accounts.length){status.textContent='Добавь хотя бы один счёт.';return;}
        const names=draft.accounts.map(account=>account.name.trim().toLocaleLowerCase('ru'));
        if(names.some(name=>!name) || new Set(names).size!==names.length){status.textContent='У каждого счёта должно быть своё непустое название.';return;}
        const profile=blankProfile();
        profile.deletedSuspects=defaultCategories.map((_,i)=>i).filter(i=>!draft.selected.includes(i));
        profile.customSuspects=[{name:'Неизвестный',portrait:unknownPortrait}];
        profile.unknownSuspect=defaultCategories.length;
        profile.hiddenAccounts=defaultAccounts.map((_,i)=>i).filter(i=>i>=draft.accounts.length);
        profile.accountOverrides={};
        draft.accounts.forEach((account,i)=>{
          const value={name:account.name.trim(),art:Number(account.art),type:Number(account.type),opening:Number(account.opening)};
          if(i<defaultAccounts.length)profile.accountOverrides[i]=value;
          else (profile.customAccounts ??= []).push(value);
        });
        try {profileStore.addProfiles([{name:draft.name,theme:'archive',data:profile}]);location.reload();}
        catch(error){console.error(error);status.textContent='Не удалось создать пользователя. Проверь доступное место.';}
      });
      const form=$('#modal form');
      function collect(source) {
        draft.accounts=[...source.querySelectorAll('[data-wizard-account]')].map(row=>({name:row.querySelector('[name="accountName"]').value,art:row.querySelector('[name="accountArt"]').value,type:row.querySelector('[name="accountType"]').value,opening:row.querySelector('[name="accountOpening"]').value}));
      }
      form.addEventListener('click',event=>{
        const remove=event.target.closest('[data-wizard-remove]');
        if(remove){collect(form);draft.accounts.splice(Number(remove.dataset.wizardRemove),1);chooseAccounts();}
        else if(event.target.id==='wizard-add-account'){collect(form);draft.accounts.push({name:'',art:0,type:0,opening:'0'});chooseAccounts();}
        else if(event.target.id==='wizard-back'){collect(form);chooseSuspects();}
      });
    }
    chooseSuspects();
  }

  function confirmClear(all) {
    const title=all?'Стереть данные всех профилей?':'Очистить профиль «'+profileStore.active().name+'»?';
    const message=all?'Все профили, операции и дела будут удалены из этого браузера.':'Операции, счета и дела активного профиля будут удалены из этого браузера.';
    open(escape(title),'<p>'+message+'</p><form class="form"><label><input type="checkbox" required> Подтверждаю удаление данных</label><div class="actions"><button type="button" class="outline" data-action="dismiss">Отмена</button><button type="submit" class="primary">Стереть данные</button></div></form>',()=>{
      if(all)profileStore.clearAll(blankProfile());
      else profileStore.clearActive(blankProfile());
      location.reload();
    });
  }

  document.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-action]');
    if(!trigger)return;
    const [action,value]=trigger.dataset.action.split(':');
    switch(action){
      case 'tab-order':editSectionOrder(movableTabs,'tabOrder','Порядок вкладок');break;
      case 'theme':profileStore.setTheme(value);render();document.querySelector('[data-action="theme:'+value+'"]')?.focus();break;
      case 'switch-profile':save();profileStore.switchTo(value);location.reload();break;
      case 'new-profile':save();newProfile();break;
      case 'backup-export':downloadBackup();break;
      case 'backup-import':save();importBackup();break;
      case 'clear-profile':confirmClear(false);break;
      case 'clear-all':confirmClear(true);break;
    }
  });
})();

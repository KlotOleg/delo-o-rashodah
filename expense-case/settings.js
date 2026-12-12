function settingsPage() {
  const active=profileStore.active();
  const themes=Object.entries(profileStore.themes).map(([id,label])=>
    '<button type="button" class="theme-choice" data-action="theme:'+id+'" aria-pressed="'+(active.theme===id)+'"><span class="theme-swatch theme-'+id+'" aria-hidden="true"></span><strong>'+label+'</strong></button>').join('');
  const profiles=profileStore.profiles().map(profile=>
    '<div class="row"><strong>'+escape(profile.name)+'</strong>'+(active.id===profile.id?'<small>Активный</small>':button('Переключиться','switch-profile:'+profile.id))+'</div>').join('');
  const backup='<div class="settings-actions">'+button('Экспортировать все данные','backup-export')+button('Импортировать копию','backup-import')+'</div><p class="muted spaced">Копия содержит данные всех профилей. Импорт добавляет профили к существующим.</p>';
  const reset='<p class="muted">Перед удалением можно сохранить резервную копию.</p><div class="settings-actions spaced">'+button('Очистить активный профиль','clear-profile','outline danger')+button('Стереть данные всех профилей','clear-all','outline danger')+'</div>';
  return '<div class="intro"><div><h1>Настройки</h1><p class="muted">Оформление, профили и данные</p></div></div><div class="split settings-grid">'+
    panel('Уведомления',reminderSettings())+panel('Оформление','<div class="theme-options">'+themes+'</div>')+
    panel('Доска подозреваемых','<div class="form"><label><input id="board-sort-manual" type="checkbox" '+(state.boardSort?.manual?'checked':'')+'> Расставлять портреты вручную</label><label><input id="board-sort-enabled" type="checkbox" '+(state.boardSort?.enabled?'checked':'')+'> Сортировать портреты по сумме расходов</label><label class="field">Период сортировки<select id="board-sort-period"><option value="week" '+(state.boardSort?.period!=='case'?'selected':'')+'>За текущую неделю</option><option value="case" '+(state.boardSort?.period==='case'?'selected':'')+'>За всё дело</option></select></label><p class="muted">При ручной расстановке перетаскивайте портреты на доске. Сортировка по сумме показывает сначала наибольшие расходы.</p></div>')+
    panel('Профили',profiles+'<div class="spaced">'+button('+ Новый профиль','new-profile','primary')+'</div>')+
    panel('Резервная копия',backup)+panel('Для теста','<label><input id="ignore-decision-date" type="checkbox" '+(state.ignoreDecisionDate?'checked':'')+'> Не учитывать системную дату при принятии решения по делу</label><p class="muted">Разрешает закрывать или продолжать текущую неделю в любой день для проверки.</p>')+panel('Удаление данных',reset)+'</div>';
}

(() => {
  document.addEventListener('change',event=>{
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
    if(!optionalList(data.customSuspects,suspect=>isObject(suspect) && socialName(suspect.name,46) && slot(suspect.portrait,32)))return false;
    const validOverrides=(value,count,property,max)=>value===undefined || isObject(value) && Object.entries(value).every(([i,record])=>
      /^\d+$/.test(i) && slot(Number(i),count) && isObject(record) && socialName(record.name,46) && slot(record[property],max));
    if(!validOverrides(data.accountOverrides,defaultAccounts.length,'art',accountArt.length) || !validOverrides(data.suspectOverrides,defaultCategories.length,'portrait',32))return false;
    const accountCount=defaultAccounts.length+(data.customAccounts?.length ?? 0), categoryCount=defaultCategories.length+(data.customSuspects?.length ?? 0);
    const validAccount=value=>slot(value,accountCount), validCategory=value=>slot(value,categoryCount);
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
    return validAccount(data.last) && optionalList(data.notes,note) &&
      (data.version===null || isObject(data.version) && int(data.version.week) && version(data.version.cats ?? data.version.cat)) &&
      list(data.links,link) && list(data.history,report) && list(data.entries,expense) &&
      list(data.transfers,entry=>timed(entry) && validAccount(entry.from) && validAccount(entry.to) && (entry.fee===undefined || number(entry.fee))) &&
      optionalList(data.income,balanceEntry) && optionalList(data.accountAdjustments,balanceEntry) &&
      optionalList(data.debts,entry=>isObject(entry) && Object.hasOwn(debtTypes,entry.type) && socialName(entry.name,70)) &&
      optionalList(data.debtMoves,entry=>timed(entry) && slot(entry.debt,data.debts?.length ?? 0) &&
        ['open','pay'].includes(entry.action) && (entry.account===null || validAccount(entry.account))) &&
      list(data.archive,item=>isObject(item) && int(item.number) && validCategory(item.culprit) && number(item.total) &&
        (item.start===undefined || int(item.start)) && (item.categoryCount===undefined || int(item.categoryCount) && item.categoryCount>=0 && item.categoryCount<=categoryCount) &&
        list(item.links,link) && item.reports?.length>0 && list(item.reports,report) && optionalList(item.entries,expense));
  }

  async function downloadBackup() {
    try {
      save();
      const saved=await saveExportFile(JSON.stringify(profileStore.backup(),null,2),'application/json','delo-o-rashodah-rezervnaya-kopiya.json');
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
    open('Новый профиль','<p>Начнёшь с пустого бюджета и нового дела.</p><form class="form">'+field('name','Имя профиля','<input NAME required maxlength="46" autofocus>')+submit('Создать профиль')+'</form>',(data,form)=>{
      const name=data.get('name').trim();
      if(!name || profileStore.profiles().some(profile=>profile.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))){
        form.elements.name.setCustomValidity(name?'Профиль с таким именем уже есть.':'Введи имя профиля.');
        form.elements.name.reportValidity();
        return;
      }
      profileStore.addProfiles([{name,theme:'archive',data:blankProfile()}]);
      location.reload();
    });
    const name=$('#modal form').elements.name;
    name.addEventListener('input',()=>name.setCustomValidity(''));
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

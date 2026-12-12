const profileStore=(()=>{
  const registryKey='expense-case-profiles-v1';
  const base={id:'default',name:'Детектив',theme:'archive'};
  const key=id=>id==='default'?'expense-case-v1':'expense-case-profile-v1:'+id;
  const themes={archive:'Архив',light:'Светлая',dark:'Ночная'};
  let registry;
  try {
    registry=JSON.parse(localStorage.getItem(registryKey));
    if(!registry?.profiles?.some(profile=>profile.id===registry.active))registry=null;
  } catch { registry=null; }
  registry ??= {active:base.id,profiles:[base]};
  const active=()=>registry.profiles.find(profile=>profile.id===registry.active);

  function saveRegistry(next) {
    localStorage.setItem(registryKey,JSON.stringify(next));
    registry=next;
  }
  function applyTheme() {
    document.documentElement.dataset.theme=active().theme ?? 'archive';
  }
  function setTheme(theme) {
    const profiles=registry.profiles.map(profile=>profile.id===registry.active ? {...profile,theme} : profile);
    saveRegistry({...registry,profiles});
    applyTheme();
  }
  function switchTo(id) {
    if(registry.profiles.some(profile=>profile.id===id))saveRegistry({...registry,active:id});
  }
  function addProfiles(input) {
    const created=input.map(profile=>({id:crypto.randomUUID(),name:profile.name,theme:profile.theme}));
    try {
      created.forEach((profile,i)=>localStorage.setItem(key(profile.id),JSON.stringify(input[i].data)));
      saveRegistry({active:created[0].id,profiles:[...registry.profiles,...created]});
    } catch(error) {
      created.forEach(profile=>localStorage.removeItem(key(profile.id)));
      throw error;
    }
  }
  function clearActive(blank) {
    localStorage.setItem(key(active().id),JSON.stringify(blank));
  }
  function clearAll(blank) {
    const created={...base,id:crypto.randomUUID()};
    const previous=registry.profiles;
    localStorage.setItem(key(created.id),JSON.stringify(blank));
    try { saveRegistry({active:created.id,profiles:[created]}); }
    catch(error) { localStorage.removeItem(key(created.id));throw error; }
    previous.forEach(profile=>localStorage.removeItem(key(profile.id)));
  }
  function backup() {
    return {
      format:'expense-case-backup',version:1,
      profiles:registry.profiles.map(profile=>({
        name:profile.name,theme:profile.theme,
        data:profile.id===registry.active?state:JSON.parse(localStorage.getItem(key(profile.id)))
      })).filter(profile=>profile.data)
    };
  }
  applyTheme();
  return {active,themes,profiles:()=>registry.profiles,setTheme,switchTo,addProfiles,clearActive,clearAll,backup,
    read:()=>JSON.parse(localStorage.getItem(key(active().id))),
    write:data=>localStorage.setItem(key(active().id),JSON.stringify(data))};
})();

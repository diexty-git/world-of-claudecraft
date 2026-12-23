// Pages-only account layer. The simulation remains local.
(() => {
  const url = 'https://ruxtssekwfdxltnipemk.supabase.co';
  const key = 'sb_publishable_oS1qnuUJNrPpsZZGM8J3vQ_SLfaSdQZ';
  const db = window.supabase.createClient(url,key,{auth:{storageKey:'woc-pages-v1',detectSessionInUrl:false}});
  const dialog = document.createElement('dialog');
  dialog.id='woc-login';
  dialog.innerHTML = `<style>
  #woc-login{box-sizing:border-box;width:min(410px,94vw);max-height:90dvh;overflow:auto;background:linear-gradient(150deg,#192941,#091222);color:#ede8d9;border:1px solid #ba9251;border-radius:14px;padding:22px;font:15px/1.45 system-ui;box-shadow:0 12px 52px #000b;margin:auto;touch-action:pan-y}
  #woc-login:not([open]){display:none}#woc-login::backdrop{background:#010610ce}
  #woc-login h2{color:#ffdc91;font:24px Georgia;margin:0 0 10px}
  #woc-login button,#woc-login input{box-sizing:border-box;display:block;width:100%;margin:7px 0;padding:10px;font:16px system-ui;color:#fff;border:1px solid #536988;background:#0b1528;border-radius:6px;min-height:44px;touch-action:manipulation}
  #woc-login input{user-select:text;-webkit-user-select:text}#woc-login button{background:#203656;cursor:pointer}
  #woc-login button.primary{background:#885324;border-color:#deb272}#woc-login button:disabled{opacity:.55}
  #woc-login small{display:block;color:#aac0d7;margin:8px 0}#woc-login [role=status]{color:#ffcb8c}
  #woc-login .pair{display:flex;gap:8px}#woc-login [hidden]{display:none!important}
  #woc-save{position:fixed;z-index:2147483645;left:50%;transform:translateX(-50%);bottom:8%;color:white;background:#211e28ee;padding:9px 14px;border:1px solid #b28443;font:14px system-ui;pointer-events:none}
  </style><h2>ClaudeCraft</h2><small id="wc-stats">Статистика загружается…</small>
  <form><label>Логин<input name="login" autocomplete="username" minlength="4" maxlength="24" required pattern="[a-zA-Z][a-zA-Z0-9_]{3,23}"></label>
  <label>Пароль<input name="pass" autocomplete="current-password" type="password" minlength="10" required></label>
  <small>Логин от 4 до 24 символов. Начните с латинской буквы, далее можно использовать латиницу, цифры и _. Пароль от 10 символов. Сохраните его, восстановления по почте пока нет.</small>
  <div class="pair"><button class="primary">Войти</button><button value="signup">Регистрация</button></div></form>
  <section hidden><strong></strong><div id="wc-list"></div><button id="wc-new" class="primary">Новый персонаж</button>
  <small>Прогресс сохраняется каждые 30 секунд. Мир одиночный. Онлайн учитывает активные аккаунты за 90 секунд.</small>
  <button id="wc-out">Выйти из аккаунта</button></section>
  <div role="status" aria-live="polite"></div><button id="wc-guest">Играть без сохранения</button><button id="wc-close">Закрыть</button>`;
  document.body.append(dialog);
  const el = s=>dialog.querySelector(s), form=el('form'), status=el('[role=status]');
  const note=document.createElement('div');note.id='woc-save';note.hidden=true;document.body.append(note);
  let pending=null, busy=false, active=null, guest=false, choose=null, timer, saving=false, stopped=false;
  function notify(s){clearTimeout(timer);note.textContent=s;note.hidden=false;timer=setTimeout(()=>note.hidden=true,4500)}
  async function rpc(op,params={}) {
    const {data,error}=await db.rpc('woc_game',{op,...params});
    if(error)throw error;
    return data;
  }
  async function run(fn){
    if(busy)return;
    busy=true;status.textContent='Подключение…';
    dialog.querySelectorAll('button:not(#wc-close)').forEach(b=>b.disabled=true);
    try{await fn();status.textContent=''}
    catch(e){status.textContent=e.message==='login_required'?'Сессия истекла. Выйдите и войдите снова.':e.message.startsWith('!')?e.message.slice(1):'Нет связи с сервисом. Попробуйте ещё раз.'}
    finally{busy=false;dialog.querySelectorAll('button').forEach(b=>b.disabled=false)}
  }
  // Pages runs one local simulation. Report cloud availability independently.
  const selector=document.getElementById('server-select');
  const panel=document.createElement('div');
  panel.className='server-select-trigger';
  panel.setAttribute('role','status');
  panel.style.cssText='display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;cursor:default;text-align:left;min-height:74px;padding:12px 16px;background:#102936;border:1px solid #977b48;border-radius:6px;color:#fff';
  panel.innerHTML='<i style="flex:none;width:10px;height:10px;border-radius:50%;background:#c9a968"></i><div><strong style="font:600 16px system-ui">Одиночный мир</strong><div style="font:14px/1.35 system-ui;color:#cee1e9">Проверяем связь…</div></div>';
  if(selector){
    selector.style.setProperty('display','none','important');
    selector.before(panel);
  }
  let epoch=0;
  async function stats(){
    const seq=++epoch;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    try {
      const {data,error}=await db.rpc('woc_stats').abortSignal(controller.signal);
      if(seq!==epoch)return;
      if(error||!data)throw Error();
      const session=(await db.auth.getSession()).data.session;
      if(seq!==epoch)return;
      panel.querySelector('i').style.background='#60dc9d';
      panel.querySelector(':scope > div > div').textContent=(session?'Облако доступно':'Облако после входа')+' · Онлайн '+data.online;
      el('#wc-stats').textContent='Аккаунты '+data.accounts+'  ·  Персонажи '+data.characters+'  ·  Онлайн '+data.online;
    } catch {
      if(seq!==epoch)return;
      panel.querySelector('i').style.background='#e2ac59';
      panel.querySelector(':scope > div > div').textContent='Нет связи с облаком';
      el('#wc-stats').textContent='Статистика недоступна';
    } finally {clearTimeout(timeout)}
  }
  void stats();
  setInterval(()=>{if(!document.hidden&&(dialog.open||panel.getClientRects().length))void stats()},60000);
  window.addEventListener('online',()=>void stats());
  window.addEventListener('offline',()=>void stats());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&panel.getClientRects().length)void stats()});
  function select(c){
    dialog.close();guest=!c && !el('form').hidden;
    if(!choose){pending={c};document.getElementById('btn-play').click();return}
    choose();
    const input=document.getElementById('char-name');
    input.value=c?.name||'';
    if(c)document.querySelector('#offline-select .mini-class[data-class="'+c.class+'"]')?.click();
  }
  async function refresh(){
    void stats();
    const {data:{session}}=await db.auth.getSession();
    form.hidden=!!session;el('section').hidden=!session;el('#wc-guest').hidden=!!session;
    if(!session)return;
    el('strong').textContent=session.user.email.split('@')[0];
    const list=el('#wc-list');list.replaceChildren();
    for(const c of await rpc('list')){
      const b=document.createElement('button');
      b.textContent=c.name+' · '+c.class+(c.gm?' · GM':'');
      b.onclick=()=>select(c);list.append(b);
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const signup=e.submitter?.value==='signup';
    run(async()=>{
      const login=form.elements.login.value.toLowerCase(),password=form.elements.pass.value;
      if(new TextEncoder().encode(password).length>72)throw Error('!Пароль длиннее 72 байт.');
      if(signup){
        const res=await fetch(url+'/functions/v1/woc-register',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({login,password})});
        if(!res.ok)throw Error(res.status===429?'!Слишком много попыток. Подождите минуту.':res.status===409?'!Логин занят.':'!Не удалось зарегистрироваться. Проверьте логин и пароль.');
      }
      const {error}=await db.auth.signInWithPassword({email:login+'@players.claudecraft.invalid',password});
      if(error)throw Error(signup?'!Аккаунт создан. Нажмите «Войти».':'!Не удалось войти. Проверьте логин и пароль.');
      form.reset();await refresh();
    })
  };
  el('#wc-out').onclick=()=>run(async()=>{const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;await refresh()});
  el('#wc-guest').onclick=()=>select(null);
  el('#wc-new').onclick=()=>select(null);
  el('#wc-close').onclick=()=>dialog.close();
  dialog.onclose=()=>form.elements.pass.value='';
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  function show(cb){choose=cb;if(cb&&pending){const {c}=pending;pending=null;select(c);return}dialog.showModal();run(refresh)}
  window.addEventListener('click',e=>{
    if(e.target.closest?.('#nav-btn-login,#nav-btn-account')){
      e.preventDefault();e.stopImmediatePropagation();show(null)
    }
  },true);
  window.woc={
    show,
    get state(){return active?.state||undefined},
    get gm(){return !!active?.gm},
    async open(name,kind){
      active=null;
      if(guest)return;
      active=await rpc('open',{nick:name,kind});
      if(active.gm)notify('GM · Меню команд в чате /dev gui');
    },
    track(sim){
      if(!active)return;
      const c=active;
      async function save(){
        if(stopped||saving||active!==c)return;
        saving=true;
        try{
          const payload=sim.serializeCharacter(sim.playerId);
          if(!payload)throw Error('empty');
          c.version=await rpc('save',{cid:c.id,rev:c.version,payload});
          if(c.version===1)notify('Персонаж сохранён');
        }catch(e){
          stopped=['save_conflict','login_required'].includes(e.message);
          notify(stopped?'Сессия изменилась. Войдите заново.':'Ошибка сохранения. Повтор через 30 секунд.');
        }finally{saving=false}
      }
      setInterval(save,30000);
      document.addEventListener('visibilitychange',()=>{if(document.hidden)void save()});
      void save();
    }
  }
})();
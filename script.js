'use strict';
const DB_KEY='amadat_db',SESSION_KEY='amadat_session',SETTINGS_KEY='amadat_settings';

const AVATARS=['👤','👨','👩','🧑','👨‍💼','👩‍💼','👨‍🔧','👩‍🔧','🧔','👱','🤵','👮','👷','🦸','🧙','🤖','🦊','🐺','🦁','🐯','⭐','🔥','💎','🌟','🎯'];

let db={
  users:[
    {id:'u1',name:'المشرف الرئيسي',username:'admin',password:'admin123',role:'admin',avatar:'👑'},
    {id:'u2',name:'خالد العلي',username:'khalid',password:'pass123',role:'assistant',avatar:'👨‍💼'},
    {id:'u3',name:'سامي الزيد',username:'sami',password:'pass123',role:'member',avatar:'👤'},
    {id:'u4',name:'فاطمة الحسن',username:'fatima',password:'pass123',role:'member',avatar:'👩‍💼'},
    {id:'u5',name:'عمر النبلسي',username:'omar',password:'pass123',role:'assistant',avatar:'👷'},
    {id:'u6',name:'ليلى العمري',username:'layla',password:'pass123',role:'member',avatar:'👩'},
    {id:'u7',name:'أحمد السليم',username:'ahmad',password:'pass123',role:'member',avatar:'🧑'},
    {id:'u8',name:'رانيا الخطيب',username:'rania',password:'pass123',role:'member',avatar:'👱'}
  ],
  customers:[
    {id:'cust_1',name:'شركة الأمل التجارية',url:'https://maps.google.com/?q=31.9522,35.9304',phone:'0791234567',categoryId:'c1',lat:31.9522,lng:35.9304,notes:'زبون قديم - يفضل التواصل صباحاً',createdAt:Date.now()-8640000},
    {id:'cust_2',name:'مؤسسة النور للبناء',url:'https://maps.google.com/?q=31.9700,35.9200',phone:'0795678901',categoryId:'c2',lat:31.970,lng:35.920,notes:'',createdAt:Date.now()-5000000},
    {id:'cust_3',name:'مخازن العقبة',url:'https://maps.google.com/?q=31.9400,35.9100',phone:'',categoryId:'c3',lat:31.940,lng:35.910,notes:'يحتاج فاتورة',createdAt:Date.now()-3000000}
  ],
  categories:[
    {id:'c1',name:'شرق عمّان',color:'#e63946',desc:'منطقة شرق عمّان'},
    {id:'c2',name:'غرب عمّان',color:'#3a86ff',desc:'منطقة غرب عمّان'},
    {id:'c3',name:'وسط البلد',color:'#2ecc71',desc:'وسط عمّان'},
    {id:'c4',name:'شمال عمّان',color:'#f39c12',desc:'منطقة شمال عمّان'},
    {id:'c5',name:'جنوب عمّان',color:'#9b59b6',desc:'منطقة جنوب عمّان'},
    {id:'c6',name:'الزرقاء',color:'#e67e22',desc:'محافظة الزرقاء'},
    {id:'c7',name:'إربد',color:'#1abc9c',desc:'محافظة إربد'}
  ],
  registrationRequests:[],
  pendingCustomers:[],
  nextId:200
};

let settings={primaryColor:'#e63946',secondaryColor:'#0d0d0d',mapsKey:''};
let currentUser=null,editingCustomerId=null,editingCategoryId=null,editingUserId=null;
let mapInstance=null,directionsService=null,directionsRenderer=null;
let startLatLng=null,endLatLng=null;
let bc=null;

function init(){
  loadDB();loadSettings();applySettings();initBC();checkSession();initParticles();setDateDisplay();
  initLogos();
}

function initLogos(){
  if(typeof HP_LOGO==='undefined') return;
  const ids=['loginLogoImg','regLogoImg','navLogoImg','sidebarLogoImg','settingsLogoImg'];
  ids.forEach(id=>{const el=document.getElementById(id);if(el)el.src=HP_LOGO;});
}

function loadDB(){try{const s=localStorage.getItem(DB_KEY);if(s)db=JSON.parse(s);}catch(e){}}
function saveDB(){localStorage.setItem(DB_KEY,JSON.stringify(db));if(bc)bc.postMessage({type:'db_updated'});updateSyncIndicator();}
function loadSettings(){try{const s=localStorage.getItem(SETTINGS_KEY);if(s)settings={...settings,...JSON.parse(s)};}catch(e){}}
function saveSettings(){localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}

function applySettings(){
  const r=document.documentElement;
  r.style.setProperty('--primary',settings.primaryColor);
  r.style.setProperty('--primary-dark',darken(settings.primaryColor));
  const cp=document.getElementById('colorPrimary');if(cp)cp.value=settings.primaryColor;
  const cs=document.getElementById('colorSecondary');if(cs)cs.value=settings.secondaryColor;
  const mk=document.getElementById('mapsKeyInput');if(mk)mk.value=settings.mapsKey||'';
}

function darken(hex){
  try{let c=hex.replace('#','');let r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);r=Math.max(0,r-40);g=Math.max(0,g-40);b=Math.max(0,b-40);return'#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');}catch(e){return'#c1121f';}
}

function initBC(){
  try{bc=new BroadcastChannel('amadat_sync');bc.onmessage=(e)=>{if(e.data.type==='db_updated'){loadDB();refreshCurrentView();showToast('تم مزامنة البيانات','info',2000);}};
  }catch(e){}
}

function updateSyncIndicator(){const el=document.getElementById('syncIndicator');if(!el)return;el.innerHTML='<span class="sync-dot"></span><span>متزامن</span>';el.className='sync-indicator';}

function checkSession(){
  try{const s=localStorage.getItem(SESSION_KEY);if(s){const d=JSON.parse(s),u=db.users.find(x=>x.id===d.userId&&x.approved!==false);if(u){currentUser=u;showApp();return;}}}catch(e){}
  showLogin();
}

function login(){
  const u=document.getElementById('loginUsername').value.trim();
  const p=document.getElementById('loginPassword').value;
  const err=document.getElementById('loginError');
  if(!u||!p){err.textContent='يرجى إدخال اسم المستخدم وكلمة المرور';return;}
  const user=db.users.find(x=>x.username===u&&x.password===p);
  if(!user){err.textContent='اسم المستخدم أو كلمة المرور غير صحيحة';return;}
  if(user.approved===false){err.textContent='حسابك قيد المراجعة. انتظر موافقة المشرف';return;}
  currentUser=user;
  const remember=document.getElementById('rememberMe').checked;
  localStorage.setItem(SESSION_KEY,JSON.stringify({userId:user.id,ts:Date.now()}));
  err.textContent='';showApp();showToast('مرحباً '+user.name+'!','success');
}

function logout(){localStorage.removeItem(SESSION_KEY);currentUser=null;showLogin();document.getElementById('loginUsername').value='';document.getElementById('loginPassword').value='';}

function showLoginView(){document.getElementById('loginView').style.display='';document.getElementById('registerView').style.display='none';document.getElementById('pendingView').style.display='none';}
function showRegisterView(){document.getElementById('loginView').style.display='none';document.getElementById('registerView').style.display='';document.getElementById('pendingView').style.display='none';}
function showPendingView(){document.getElementById('loginView').style.display='none';document.getElementById('registerView').style.display='none';document.getElementById('pendingView').style.display='';}

function registerRequest(){
  const name=document.getElementById('regName').value.trim();
  const username=document.getElementById('regUsername').value.trim();
  const password=document.getElementById('regPassword').value;
  const phone=document.getElementById('regPhone').value.trim();
  const err=document.getElementById('regError');
  if(!name){err.textContent='الاسم مطلوب';return;}
  if(!username){err.textContent='اسم المستخدم مطلوب';return;}
  if(!password){err.textContent='كلمة المرور مطلوبة';return;}
  if(db.users.find(u=>u.username===username)||db.registrationRequests.find(r=>r.username===username)){err.textContent='اسم المستخدم مستخدم بالفعل';return;}
  db.registrationRequests.push({id:'req_'+(++db.nextId),name,username,password,phone,requestedAt:Date.now()});
  saveDB();updateBadges();showPendingView();
}

function showLogin(){document.getElementById('loginPage').classList.add('active');document.getElementById('mainApp').classList.remove('active');showLoginView();}

function showApp(){
  document.getElementById('loginPage').classList.remove('active');document.getElementById('mainApp').classList.add('active');
  setupUIForRole();showSection('dashboard');initMap();initProfileSection();updateBadges();
}

function setupUIForRole(){
  const isAdmin=currentUser.role==='admin';
  const isAssistant=currentUser.role==='assistant'||isAdmin;
  ['requestsMenu','pendingCustMenu','usersMenu','settingsMenu'].forEach(id=>{
    const el=document.getElementById(id);if(el)el.style.display=isAdmin?'flex':'none';
  });
  const nb=document.getElementById('notifBtn');if(nb)nb.style.display=isAdmin?'flex':'none';
  const statPCard=document.getElementById('statPendingCard');if(statPCard)statPCard.style.display=isAdmin?'block':'none';
  const nb2=document.getElementById('navUserBadge');
  if(nb2)nb2.textContent=currentUser.role==='admin'?'مشرف':currentUser.role==='assistant'?'مساعد':'عضو';
  const nn=document.getElementById('navUserName');if(nn)nn.textContent=currentUser.name;
  const na=document.getElementById('navAvatar');if(na)na.textContent=currentUser.avatar||'👤';
}

function updateBadges(){
  const reqs=db.registrationRequests.length;
  const pendCusts=(db.pendingCustomers||[]).length;
  const total=reqs+pendCusts;
  const nc=document.getElementById('notifCount');if(nc)nc.textContent=total;
  const mrb=document.getElementById('menuRequestsBadge');
  if(mrb){mrb.textContent=reqs;mrb.style.display=reqs>0?'block':'none';}
  const mpcb=document.getElementById('menuPendingCustBadge');
  if(mpcb){mpcb.textContent=pendCusts;mpcb.style.display=pendCusts>0?'block':'none';}
}

function showSection(name){
  document.querySelectorAll('.content-section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.menu-item').forEach(m=>m.classList.remove('active'));
  const sec=document.getElementById('sec-'+name);if(sec)sec.classList.add('active');
  const mi=document.querySelector('[data-section="'+name+'"]');if(mi)mi.classList.add('active');
  if(window.innerWidth<=768){document.getElementById('sidebar').classList.remove('open');document.getElementById('sidebarOverlay').classList.remove('active');}
  refreshCurrentView(name);
}

function refreshCurrentView(section){
  const active=section||Array.from(document.querySelectorAll('.content-section.active')).map(e=>e.id.replace('sec-',''))[0];
  switch(active){
    case'dashboard':renderDashboard();break;
    case'customers':renderCustomers();break;
    case'categories':renderCategories();break;
    case'users':renderUsers();break;
    case'requests':renderRequests();break;
    case'pending-customers':renderPendingCustomers();break;
    case'map':renderRouteCustList();break;
    case'profile':initProfileSection();break;
  }
}

function toggleSidebar(){const s=document.getElementById('sidebar'),o=document.getElementById('sidebarOverlay');s.classList.toggle('open');o.classList.toggle('active');}

// DASHBOARD
function renderDashboard(){
  document.getElementById('statTotal').textContent=db.customers.length;
  document.getElementById('statCats').textContent=db.categories.length;
  document.getElementById('statUsers').textContent=db.users.length;
  if(currentUser.role==='admin'){
    const p=(db.registrationRequests||[]).length+(db.pendingCustomers||[]).length;
    const pEl=document.getElementById('statPending');if(pEl)pEl.textContent=p;
  }
  const recent=[...db.customers].reverse().slice(0,5);
  const rEl=document.getElementById('recentCustomers');
  if(recent.length===0){rEl.innerHTML='<div class="empty-state"><div class="empty-icon">&#128101;</div><div class="empty-text">لا يوجد زبائن بعد</div></div>';return;}
  rEl.innerHTML=recent.map(c=>{const cat=db.categories.find(ct=>ct.id===c.categoryId);return`<div class="recent-item" onclick="showSection('customers')"><div class="recent-avatar">&#128100;</div><div class="recent-info"><div class="recent-name">${escHtml(c.name)}</div><div class="recent-sub">${cat?cat.name:'بدون تصنيف'}${c.phone?' · '+c.phone:''}</div></div></div>`;}).join('');
  const maxCnt=Math.max(...db.categories.map(c=>db.customers.filter(cu=>cu.categoryId===c.id).length),1);
  document.getElementById('catChart').innerHTML=db.categories.map(cat=>{const cnt=db.customers.filter(c=>c.categoryId===cat.id).length;const pct=Math.round((cnt/maxCnt)*100);return`<div class="cat-bar"><div class="cat-bar-label">${escHtml(cat.name)}</div><div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%;background:${cat.color}"></div></div><div class="cat-bar-count">${cnt}</div></div>`;}).join('');
}

function setDateDisplay(){const el=document.getElementById('currentDate');if(el)el.textContent=new Date().toLocaleDateString('ar-JO',{weekday:'long',year:'numeric',month:'long',day:'numeric'});}

// CUSTOMERS
function renderCustomers(){
  const search=(document.getElementById('custSearch')?.value||'').trim().toLowerCase();
  const filterCat=document.getElementById('filterCat')?.value||'';
  const fe=document.getElementById('filterCat');
  if(fe){const cur=fe.value;fe.innerHTML='<option value="">كل التصنيفات</option>'+db.categories.map(c=>`<option value="${c.id}" ${cur===c.id?'selected':''}>${c.name}</option>`).join('');fe.value=cur;}
  let custs=db.customers.filter(c=>{const ms=!search||c.name.toLowerCase().includes(search)||(c.phone&&c.phone.includes(search));const mc=!filterCat||c.categoryId===filterCat;return ms&&mc;});
  const grid=document.getElementById('customersGrid');
  const isAdmin=currentUser.role==='admin';const isAssistant=currentUser.role==='assistant'||isAdmin;
  if(custs.length===0){grid.innerHTML='<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">&#128269;</div><div class="empty-text">لا يوجد نتائج</div></div>';return;}
  grid.innerHTML=custs.map(c=>{const cat=db.categories.find(ct=>ct.id===c.categoryId);const catBg=cat?hexRgba(cat.color,0.13):'rgba(255,255,255,0.05)';const catColor=cat?cat.color:'#888';return`<div class="customer-card" id="ccard-${c.id}"><div class="cust-header"><div class="cust-avatar">&#128100;</div><div class="cust-info"><div class="cust-name">${escHtml(c.name)}</div>${cat?`<span class="cust-cat" style="background:${catBg};color:${catColor};border:1px solid ${catColor}40">${cat.name}</span>`:''}</div><div class="cust-actions"><button class="action-btn" onclick="openEditCustomer('${c.id}')" title="تعديل">&#9999;</button>${isAssistant?`<button class="action-btn del" onclick="deleteCustomer('${c.id}')" title="حذف">&#128465;</button>`:''}</div></div><div class="cust-details"><div class="cust-detail">&#127760; <a href="${escHtml(c.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">زيارة الموقع</a></div>${c.phone?`<div class="cust-detail">&#128222; <a href="tel:${escHtml(c.phone)}">${escHtml(c.phone)}</a></div>`:''} ${c.lat&&c.lng?`<div class="cust-detail">&#128205; ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}</div>`:''} ${c.createdAt?`<div class="cust-detail">&#128197; ${new Date(c.createdAt).toLocaleDateString('ar-JO')}</div>`:''} ${c.notes?`<div class="cust-notes">&#128221; ${escHtml(c.notes)}</div>`:''}</div></div>`;}).join('');
}

function openAddCustomer(){
  editingCustomerId=null;
  document.getElementById('customerModalTitle').textContent='إضافة زبون جديد';
  clearCustomerForm();populateCatSelect('custCategory');
  const pn=document.getElementById('custPendingNote');
  if(pn)pn.style.display=currentUser.role==='member'?'block':'none';
  openModal('customerModal');
}

function openEditCustomer(id){
  const c=db.customers.find(x=>x.id===id);if(!c)return;
  editingCustomerId=id;
  document.getElementById('customerModalTitle').textContent='تعديل بيانات الزبون';
  document.getElementById('custName').value=c.name||'';
  document.getElementById('custUrl').value=c.url||'';
  document.getElementById('custPhone').value=c.phone||'';
  document.getElementById('custNotes').value=c.notes||'';
  document.getElementById('custLat').value=c.lat||'';
  document.getElementById('custLng').value=c.lng||'';
  populateCatSelect('custCategory',c.categoryId);
  const pn=document.getElementById('custPendingNote');if(pn)pn.style.display='none';
  openModal('customerModal');
}

function clearCustomerForm(){['custName','custUrl','custPhone','custNotes','custLat','custLng'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});}

function saveCustomer(){
  const name=document.getElementById('custName').value.trim();
  const url=document.getElementById('custUrl').value.trim();
  const phone=document.getElementById('custPhone').value.trim();
  const notes=document.getElementById('custNotes').value.trim();
  const categoryId=document.getElementById('custCategory').value;
  const lat=parseFloat(document.getElementById('custLat').value)||null;
  const lng=parseFloat(document.getElementById('custLng').value)||null;
  if(!name){showToast('اسم الزبون مطلوب','error');return;}
  if(!url){showToast('رابط الموقع مطلوب','error');return;}
  if(!isValidUrl(url)){showToast('رابط الموقع غير صالح','error');return;}
  if(editingCustomerId){
    const idx=db.customers.findIndex(c=>c.id===editingCustomerId);
    if(idx!==-1)db.customers[idx]={...db.customers[idx],name,url,phone,notes,categoryId,lat,lng,updatedAt:Date.now()};
    showToast('تم التعديل بنجاح','success');
  } else {
    const cust={id:'cust_'+(++db.nextId),name,url,phone,notes,categoryId,lat,lng,createdAt:Date.now(),createdBy:currentUser.id};
    if(currentUser.role==='member'){
      if(!db.pendingCustomers)db.pendingCustomers=[];
      db.pendingCustomers.push({...cust,requestedBy:currentUser.id,requestedByName:currentUser.name});
      showToast('تم إرسال الطلب للمشرف للموافقة','warning');
    } else {
      db.customers.push(cust);showToast('تم إضافة الزبون بنجاح','success');
    }
  }
  saveDB();closeModal('customerModal');renderCustomers();renderDashboard();updateBadges();
}

function deleteCustomer(id){
  if(!confirm('هل أنت متأكد من حذف هذا الزبون؟'))return;
  db.customers=db.customers.filter(c=>c.id!==id);saveDB();renderCustomers();renderDashboard();showToast('تم الحذف','info');
}

function extractCoordsFromUrl(){
  const url=document.getElementById('custUrl').value.trim();const c=parseGMapsUrl(url);
  if(c){document.getElementById('custLat').value=c.lat;document.getElementById('custLng').value=c.lng;showToast('تم استخراج الإحداثيات','success');}
  else showToast('تعذر استخراج الإحداثيات','warning');
}

function parseGMapsUrl(url){
  try{let m;m=url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);if(m)return{lat:parseFloat(m[1]),lng:parseFloat(m[2])};m=url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);if(m)return{lat:parseFloat(m[1]),lng:parseFloat(m[2])};m=url.match(/ll=(-?\d+\.\d+),(-?\d+\.\d+)/);if(m)return{lat:parseFloat(m[1]),lng:parseFloat(m[2])};}catch(e){}return null;
}

// CATEGORIES
function renderCategories(){
  const grid=document.getElementById('categoriesGrid');
  const isAdmin=currentUser.role==='admin';const isAssistant=currentUser.role==='assistant'||isAdmin;
  const addBtn=document.getElementById('addCatBtn');if(addBtn)addBtn.style.display=isAssistant?'':'none';
  if(db.categories.length===0){grid.innerHTML='<div class="empty-state"><div class="empty-icon">&#127991;</div><div class="empty-text">لا يوجد تصنيفات</div></div>';return;}
  grid.innerHTML=db.categories.map(cat=>{const cnt=db.customers.filter(c=>c.categoryId===cat.id).length;return`<div class="cat-card"><div class="cat-color-dot" style="background:${hexRgba(cat.color,0.18)};border:2px solid ${cat.color}"><span style="font-size:20px">&#127991;</span></div><div style="flex:1"><div class="cat-name">${escHtml(cat.name)}</div>${cat.desc?`<div class="cat-desc">${escHtml(cat.desc)}</div>`:''}<div class="cat-count">${cnt} زبون</div></div><div class="cat-card-actions">${isAssistant?`<button class="action-btn" onclick="openEditCategory('${cat.id}')">&#9999;</button>`:''}${isAdmin?`<button class="action-btn del" onclick="deleteCategory('${cat.id}')">&#128465;</button>`:''}</div></div>`;}).join('');
}

function openAddCategory(){editingCategoryId=null;document.getElementById('categoryModalTitle').textContent='إضافة تصنيف';document.getElementById('catName').value='';document.getElementById('catDesc').value='';document.getElementById('catColor').value='#e63946';openModal('categoryModal');}
function openEditCategory(id){const cat=db.categories.find(c=>c.id===id);if(!cat)return;editingCategoryId=id;document.getElementById('categoryModalTitle').textContent='تعديل التصنيف';document.getElementById('catName').value=cat.name;document.getElementById('catDesc').value=cat.desc||'';document.getElementById('catColor').value=cat.color;openModal('categoryModal');}

function saveCategory(){
  const name=document.getElementById('catName').value.trim();const color=document.getElementById('catColor').value;const desc=document.getElementById('catDesc').value.trim();
  if(!name){showToast('اسم التصنيف مطلوب','error');return;}
  if(editingCategoryId){const idx=db.categories.findIndex(c=>c.id===editingCategoryId);if(idx!==-1)db.categories[idx]={...db.categories[idx],name,color,desc};showToast('تم تعديل التصنيف','success');}
  else{db.categories.push({id:'cat_'+(++db.nextId),name,color,desc});showToast('تم إضافة التصنيف','success');}
  saveDB();closeModal('categoryModal');renderCategories();
}

function deleteCategory(id){
  if(!confirm('هل تريد حذف هذا التصنيف؟'))return;
  db.customers.forEach(c=>{if(c.categoryId===id)c.categoryId='';});db.categories=db.categories.filter(c=>c.id!==id);saveDB();renderCategories();showToast('تم الحذف','info');
}

// PROFILE
function initProfileSection(){
  if(!currentUser)return;
  document.getElementById('profileName').value=currentUser.name||'';
  document.getElementById('profileUsername').value=currentUser.username||'';
  document.getElementById('profileRole').value=currentUser.role==='admin'?'مشرف':currentUser.role==='assistant'?'مساعد المشرف':'عضو';
  document.getElementById('profilePassword').value='';
  document.getElementById('profileAvatar').textContent=currentUser.avatar||'👤';
  renderEmojiGrid();
}

function renderEmojiGrid(){
  const grid=document.getElementById('emojiGrid');
  if(!grid)return;
  grid.innerHTML=AVATARS.map(e=>`<button class="emoji-btn${currentUser.avatar===e?' selected':''}" onclick="selectAvatar('${e}')">${e}</button>`).join('');
}

function selectAvatar(emoji){
  currentUser.avatar=emoji;
  document.getElementById('profileAvatar').textContent=emoji;
  document.getElementById('navAvatar').textContent=emoji;
  renderEmojiGrid();
}

function toggleAvatarPicker(){const p=document.getElementById('avatarPicker');p.style.display=p.style.display==='none'?'block':'none';}

function saveProfile(){
  const name=document.getElementById('profileName').value.trim();
  const password=document.getElementById('profilePassword').value;
  if(!name){showToast('الاسم مطلوب','error');return;}
  const idx=db.users.findIndex(u=>u.id===currentUser.id);
  if(idx!==-1){
    db.users[idx].name=name;
    if(password)db.users[idx].password=password;
    db.users[idx].avatar=currentUser.avatar||'👤';
    currentUser={...db.users[idx]};
  }
  saveDB();setupUIForRole();
  document.getElementById('navUserName').textContent=name;
  document.getElementById('navAvatar').textContent=currentUser.avatar||'👤';
  showToast('تم حفظ التغييرات','success');
}

// REGISTRATION REQUESTS
function renderRequests(){
  const list=document.getElementById('requestsList');
  if(!db.registrationRequests||db.registrationRequests.length===0){list.innerHTML='<div class="empty-state"><div class="empty-icon">&#128203;</div><div class="empty-text">لا يوجد طلبات تسجيل</div></div>';return;}
  list.innerHTML=db.registrationRequests.map(r=>`<div class="request-card"><div style="font-size:28px">&#128100;</div><div class="request-info"><div class="request-name">${escHtml(r.name)}</div><div class="request-sub">@${escHtml(r.username)}${r.phone?' · '+r.phone:''} · ${new Date(r.requestedAt).toLocaleDateString('ar-JO')}</div></div><div class="request-actions"><button class="btn-approve" onclick="approveRequest('${r.id}')">&#10003; قبول</button><button class="btn-reject" onclick="rejectRequest('${r.id}')">&#10007; رفض</button></div></div>`).join('');
}

function approveRequest(id){
  const req=db.registrationRequests.find(r=>r.id===id);if(!req)return;
  db.users.push({id:'usr_'+(++db.nextId),name:req.name,username:req.username,password:req.password,phone:req.phone||'',role:'member',avatar:'👤',approved:true});
  db.registrationRequests=db.registrationRequests.filter(r=>r.id!==id);
  saveDB();renderRequests();updateBadges();showToast('تم قبول طلب '+req.name,'success');
}

function rejectRequest(id){
  if(!confirm('هل تريد رفض هذا الطلب؟'))return;
  db.registrationRequests=db.registrationRequests.filter(r=>r.id!==id);
  saveDB();renderRequests();updateBadges();showToast('تم رفض الطلب','info');
}

// PENDING CUSTOMERS
function renderPendingCustomers(){
  if(!db.pendingCustomers)db.pendingCustomers=[];
  const list=document.getElementById('pendingCustomersList');
  if(db.pendingCustomers.length===0){list.innerHTML='<div class="empty-state"><div class="empty-icon">&#9203;</div><div class="empty-text">لا يوجد طلبات زبائن معلقة</div></div>';return;}
  list.innerHTML=db.pendingCustomers.map(c=>{const cat=db.categories.find(ct=>ct.id===c.categoryId);return`<div class="pending-cust-card"><div style="font-size:28px">&#128100;</div><div class="request-info"><div class="request-name">${escHtml(c.name)}</div><div class="request-sub">من: ${escHtml(c.requestedByName||'')} · ${cat?cat.name:'بدون تصنيف'}${c.phone?' · '+c.phone:''}</div>${c.notes?`<div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px">${escHtml(c.notes)}</div>`:''}<div style="margin-top:4px"><a href="${escHtml(c.url)}" target="_blank" style="font-size:0.8rem;color:var(--primary)">عرض الموقع</a></div></div><div class="request-actions"><button class="btn-approve" onclick="approvePendingCust('${c.id}')">&#10003; قبول</button><button class="btn-reject" onclick="rejectPendingCust('${c.id}')">&#10007; رفض</button></div></div>`;}).join('');
}

function approvePendingCust(id){
  const cust=db.pendingCustomers.find(c=>c.id===id);if(!cust)return;
  const {requestedBy,requestedByName,...cleanCust}=cust;
  db.customers.push({...cleanCust,approvedAt:Date.now()});
  db.pendingCustomers=db.pendingCustomers.filter(c=>c.id!==id);
  saveDB();renderPendingCustomers();renderDashboard();updateBadges();showToast('تم قبول الزبون وإضافته','success');
}

function rejectPendingCust(id){
  if(!confirm('هل تريد رفض هذا الطلب؟'))return;
  db.pendingCustomers=db.pendingCustomers.filter(c=>c.id!==id);
  saveDB();renderPendingCustomers();updateBadges();showToast('تم رفض الطلب','info');
}

// USERS
function renderUsers(){
  if(currentUser.role!=='admin'){showSection('dashboard');return;}
  document.getElementById('usersList').innerHTML=db.users.map(u=>`<div class="user-row"><div class="user-avatar">${u.avatar||'👤'}</div><div style="flex:1"><div class="user-name">${escHtml(u.name)}</div><div class="user-username">@${escHtml(u.username)}</div></div><span class="user-role-badge role-${u.role}">${u.role==='admin'?'مشرف':u.role==='assistant'?'مساعد':'عضو'}</span><div class="user-actions">${u.id!=='u1'?`<button class="action-btn" onclick="openEditUser('${u.id}')">&#9999;</button><button class="action-btn del" onclick="deleteUser('${u.id}')">&#128465;</button>`:'<span style="font-size:0.73rem;color:var(--text-muted)">رئيسي</span>'}</div></div>`).join('');
}

function openAddUser(){editingUserId=null;document.getElementById('userModalTitle').textContent='إضافة مستخدم';['userName','userUsername','userPassword'].forEach(id=>document.getElementById(id).value='');document.getElementById('userRole').value='member';openModal('userModal');}
function openEditUser(id){const u=db.users.find(x=>x.id===id);if(!u)return;editingUserId=id;document.getElementById('userModalTitle').textContent='تعديل المستخدم';document.getElementById('userName').value=u.name;document.getElementById('userUsername').value=u.username;document.getElementById('userPassword').value='';document.getElementById('userRole').value=u.role;openModal('userModal');}

function saveUser(){
  const name=document.getElementById('userName').value.trim();const username=document.getElementById('userUsername').value.trim();const password=document.getElementById('userPassword').value;const role=document.getElementById('userRole').value;
  if(!name||!username){showToast('الاسم واسم المستخدم مطلوبان','error');return;}
  if(!editingUserId&&!password){showToast('كلمة المرور مطلوبة','error');return;}
  if(db.users.find(u=>u.username===username&&u.id!==editingUserId)){showToast('اسم المستخدم مستخدم','error');return;}
  if(editingUserId){const idx=db.users.findIndex(u=>u.id===editingUserId);if(idx!==-1){db.users[idx]={...db.users[idx],name,username,role};if(password)db.users[idx].password=password;}showToast('تم التعديل','success');}
  else{db.users.push({id:'usr_'+(++db.nextId),name,username,password,role,avatar:'👤'});showToast('تم إضافة المستخدم','success');}
  saveDB();closeModal('userModal');renderUsers();
}

function deleteUser(id){if(id==='u1'){showToast('لا يمكن حذف المشرف الرئيسي','error');return;}if(!confirm('حذف هذا المستخدم؟'))return;db.users=db.users.filter(u=>u.id!==id);saveDB();renderUsers();showToast('تم الحذف','info');}

// SETTINGS
function applyColors(){settings.primaryColor=document.getElementById('colorPrimary').value;settings.secondaryColor=document.getElementById('colorSecondary').value;document.documentElement.style.setProperty('--primary',settings.primaryColor);document.documentElement.style.setProperty('--primary-dark',darken(settings.primaryColor));document.documentElement.style.setProperty('--bg-dark',settings.secondaryColor);saveSettings();showToast('تم تطبيق الألوان','success');}
function resetColors(){settings.primaryColor='#e63946';settings.secondaryColor='#0d0d0d';document.getElementById('colorPrimary').value='#e63946';document.getElementById('colorSecondary').value='#0d0d0d';applyColors();}
function saveMapsKey(){settings.mapsKey=document.getElementById('mapsKeyInput').value.trim();saveSettings();showToast('تم الحفظ','success');loadGoogleMapsScript();}

// MAP
function initMap(){if(settings.mapsKey&&!window.google)loadGoogleMapsScript();else if(window.google)createMap();else showMapPlaceholder();}

function loadGoogleMapsScript(){
  if(!settings.mapsKey){showMapPlaceholder();return;}
  const ex=document.querySelector('script[data-maps]');if(ex)ex.remove();
  const s=document.createElement('script');s.src=`https://maps.googleapis.com/maps/api/js?key=${settings.mapsKey}&callback=onMapsLoaded&language=ar`;s.async=true;s.defer=true;s.setAttribute('data-maps','true');s.onerror=()=>showToast('خطأ في تحميل خرائط Google','error');document.head.appendChild(s);
}

window.onMapsLoaded=function(){createMap();showToast('تم تحميل خرائط Google','success');};

function createMap(){
  if(!window.google)return;
  const el=document.getElementById('googleMap');if(!el)return;
  mapInstance=new google.maps.Map(el,{center:{lat:31.9522,lng:35.9304},zoom:11,styles:darkMapStyle()});
  directionsService=new google.maps.DirectionsService();
  directionsRenderer=new google.maps.DirectionsRenderer({map:mapInstance,polylineOptions:{strokeColor:'#e63946',strokeWeight:4}});
}

function showMapPlaceholder(){const el=document.getElementById('googleMap');if(el)el.innerHTML='<div class="map-placeholder"><div style="font-size:48px">&#128506;</div><div style="font-size:1rem;font-weight:700;color:var(--text)">خريطة Google Maps</div><div style="font-size:0.85rem">أضف مفتاح API في <strong style="color:var(--primary)">الإعدادات</strong></div></div>';}

function geocodeStart(){const a=document.getElementById('startPoint').value.trim();if(!a)return;geocodeAddress(a,r=>{startLatLng=r;showToast('تم تحديد نقطة البداية','success');if(mapInstance)mapInstance.setCenter(r);});}
function geocodeEnd(){const a=document.getElementById('endPoint').value.trim();if(!a)return;geocodeAddress(a,r=>{endLatLng=r;showToast('تم تحديد نقطة النهاية','success');});}
function geocodeAddress(address,cb){if(!window.google){showToast('خرائط Google غير محملة','error');return;}new google.maps.Geocoder().geocode({address:address+', الأردن'},(res,status)=>{if(status==='OK'&&res[0])cb(res[0].geometry.location);else showToast('تعذر تحديد الموقع','error');});}

function renderRouteCustList(){
  const el=document.getElementById('routeCustomerSelect');if(!el)return;
  const custs=db.customers.filter(c=>c.lat&&c.lng);
  if(custs.length===0){el.innerHTML='<div style="font-size:0.8rem;color:var(--text-muted);padding:8px">لا يوجد زبائن بإحداثيات محددة</div>';return;}
  el.innerHTML=custs.map(c=>`<label class="route-cust-item"><input type="checkbox" value="${c.id}" class="route-cust-check"><span>${escHtml(c.name)}</span></label>`).join('');
}

function calcRoute(){
  if(!window.google){showToast('خرائط Google غير محملة','error');return;}
  if(!startLatLng){showToast('حدد نقطة البداية','error');return;}
  if(!endLatLng){showToast('حدد نقطة النهاية','error');return;}
  const checked=Array.from(document.querySelectorAll('.route-cust-check:checked')).map(e=>e.value);
  if(!checked.length){showToast('اختر زبوناً واحداً على الأقل','error');return;}
  const waypoints=checked.map(id=>{const c=db.customers.find(x=>x.id===id);return{location:new google.maps.LatLng(c.lat,c.lng),stopover:true};});
  directionsRenderer.setMap(mapInstance);
  directionsService.route({origin:startLatLng,destination:endLatLng,waypoints,optimizeWaypoints:true,travelMode:google.maps.TravelMode.DRIVING},(res,status)=>{
    if(status==='OK'){
      directionsRenderer.setDirections(res);
      const dist=res.routes[0].legs.reduce((s,l)=>s+l.distance.value,0);
      const time=res.routes[0].legs.reduce((s,l)=>s+l.duration.value,0);
      const order=res.routes[0].waypoint_order;
      const names=checked.map(id=>db.customers.find(c=>c.id===id)?.name||'');
      let html=`<strong>المسار الأمثل - ${(dist/1000).toFixed(1)} كم · ${Math.round(time/60)} دقيقة</strong><br>`;
      html+=`<div class="route-step"><div class="route-step-num">&#128640;</div>نقطة البداية</div>`;
      order.forEach((wi,i)=>html+=`<div class="route-step"><div class="route-step-num">${i+1}</div>${escHtml(names[wi])}</div>`);
      html+=`<div class="route-step"><div class="route-step-num">&#127937;</div>نقطة النهاية</div>`;
      const info=document.getElementById('routeInfo');info.innerHTML=html;info.classList.add('active');
    } else showToast('خطأ في حساب المسار','error');
  });
}

// GLOBAL SEARCH
function globalSearchFn(){
  const q=document.getElementById('globalSearch').value.trim().toLowerCase();
  const el=document.getElementById('searchResults');
  if(q.length<2){el.classList.remove('active');return;}
  const matches=db.customers.filter(c=>c.name.toLowerCase().includes(q)||(c.phone&&c.phone.includes(q))).slice(0,6);
  if(!matches.length){el.innerHTML='<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:0.83rem">لا يوجد نتائج</div>';el.classList.add('active');return;}
  el.innerHTML=matches.map(c=>{const cat=db.categories.find(ct=>ct.id===c.categoryId);return`<div class="search-result-item" onclick="goToCustomer('${c.id}')"><span>&#128100;</span><div><div style="font-size:0.88rem;font-weight:600">${escHtml(c.name)}</div><div style="font-size:0.76rem;color:var(--text-muted)">${cat?cat.name:''}${c.phone?' · '+c.phone:''}</div></div></div>`;}).join('');
  el.classList.add('active');
}

function goToCustomer(id){
  document.getElementById('globalSearch').value='';document.getElementById('searchResults').classList.remove('active');
  showSection('customers');setTimeout(()=>{const card=document.getElementById('ccard-'+id);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.style.borderColor='var(--primary)';setTimeout(()=>card.style.borderColor='',2000);}},150);
}

document.addEventListener('click',e=>{if(!e.target.closest('.search-bar'))document.getElementById('searchResults')?.classList.remove('active');});

// MODALS
function openModal(id){document.getElementById(id).classList.add('active');}
function closeModal(id){document.getElementById(id).classList.remove('active');}

document.querySelectorAll('.modal-overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('active');}));
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&document.getElementById('loginPage').classList.contains('active'))login();
  if(e.key==='Escape')document.querySelectorAll('.modal-overlay.active').forEach(m=>m.classList.remove('active'));
});

// HELPERS
function populateCatSelect(id,selectedId=''){const el=document.getElementById(id);if(!el)return;el.innerHTML='<option value="">بدون تصنيف</option>'+db.categories.map(c=>`<option value="${c.id}"${selectedId===c.id?' selected':''}>${c.name}</option>`).join('');}
function isValidUrl(s){try{const u=new URL(s);return u.protocol==='http:'||u.protocol==='https:';}catch(e){return false;}}
function escHtml(s){if(!s)return'';return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');}
function hexRgba(hex,a){try{let c=hex.replace('#','');if(c.length===3)c=c.split('').map(x=>x+x).join('');const r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);return`rgba(${r},${g},${b},${a})`;}catch(e){return`rgba(230,57,70,${a})`;}}

function showToast(msg,type='info',dur=3000){
  const c=document.getElementById('toastContainer');
  const icons={success:'✅',error:'❌',info:'ℹ️',warning:'⚠️'};
  const t=document.createElement('div');t.className='toast '+type;t.innerHTML=`<span>${icons[type]||'ℹ️'}</span><span>${msg}</span>`;c.appendChild(t);
  setTimeout(()=>{t.style.cssText='opacity:0;transform:translateX(-28px);transition:all 0.3s;';setTimeout(()=>t.remove(),300);},dur);
}

function initParticles(){
  const c=document.getElementById('particles');if(!c)return;
  for(let i=0;i<28;i++){const p=document.createElement('div');p.className='particle';p.style.left=Math.random()*100+'%';const sz=(Math.random()*3+1)+'px';p.style.width=sz;p.style.height=sz;p.style.animationDuration=(Math.random()*10+8)+'s';p.style.animationDelay=(Math.random()*10)+'s';c.appendChild(p);}
}

function darkMapStyle(){return[{elementType:'geometry',stylers:[{color:'#1a1a1a'}]},{elementType:'labels.text.stroke',stylers:[{color:'#1a1a1a'}]},{elementType:'labels.text.fill',stylers:[{color:'#746855'}]},{featureType:'road',elementType:'geometry',stylers:[{color:'#2a2a2a'}]},{featureType:'road.arterial',stylers:[{color:'#373737'}]},{featureType:'road.highway',stylers:[{color:'#3c3c3c'}]},{featureType:'water',elementType:'geometry',stylers:[{color:'#000'}]},{featureType:'poi',stylers:[{visibility:'off'}]},{featureType:'transit',stylers:[{visibility:'off'}]}];}

document.addEventListener('DOMContentLoaded',init);
window.addEventListener('storage',e=>{if(e.key===DB_KEY){loadDB();refreshCurrentView();}});
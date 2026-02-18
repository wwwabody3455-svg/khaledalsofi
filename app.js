// ═══════════════════════════════════════
//  STORAGE HELPERS
// ═══════════════════════════════════════
const DB = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

// ═══════════════════════════════════════
//  INITIAL DATA
// ═══════════════════════════════════════
function initData() {
  // Users
  if (!DB.get('crm_users')) {
    DB.set('crm_users', [{
      id: 'admin_root',
      username: 'admin',
      password: btoa('admin123'),  // base64 (simple obfuscation)
      fullname: 'المشرف الرئيسي',
      role: 'admin',  // admin | subadmin | user | blocked
      createdAt: new Date().toISOString(),
      permissions: { approve: true, edit: true, delete: true, manageUsers: true, manageRegions: true }
    }]);
  }
  if (!DB.get('crm_customers'))   DB.set('crm_customers', []);
  if (!DB.get('crm_regions'))     DB.set('crm_regions', ['البيادر','ماركا','الجبيهة','الرابية','أم أذينة','المدينة الطبية','خلدا','الصويفية','وادي السير','الزرقاء','إربد','العقبة']);
  if (!DB.get('crm_pending'))     DB.set('crm_pending', []);   // pending customer additions
  if (!DB.get('crm_reg_pending')) DB.set('crm_reg_pending', []); // pending registrations
  if (!DB.get('crm_log'))         DB.set('crm_log', []);
  if (!DB.get('crm_theme'))       DB.set('crm_theme', 'dark');
}

// ═══════════════════════════════════════
//  STATE
// ═══════════════════════════════════════
let currentUser = null;
let activeFilter = 'all';
let listMode = false;
let editId = null;
const todayStr = new Date().toDateString();

// Getters
const users      = () => DB.get('crm_users') || [];
const customers  = () => DB.get('crm_customers') || [];
const regions    = () => DB.get('crm_regions') || [];
const pending    = () => DB.get('crm_pending') || [];
const regPending = () => DB.get('crm_reg_pending') || [];
const logs       = () => DB.get('crm_log') || [];

function isAdmin()    { return currentUser?.role === 'admin'; }
function isSubAdmin() { return currentUser?.role === 'subadmin'; }
function canApprove() { return isAdmin() || (isSubAdmin() && currentUser?.permissions?.approve); }
function canEdit()    { return isAdmin() || (isSubAdmin() && currentUser?.permissions?.edit); }
function canDelete()  { return isAdmin() || (isSubAdmin() && currentUser?.permissions?.delete); }
function canManageUsers() { return isAdmin(); }
function canManageRegions() { return isAdmin() || (isSubAdmin() && currentUser?.permissions?.manageRegions); }

// ═══════════════════════════════════════
//  ACTIVITY LOG
// ═══════════════════════════════════════
function addLog(icon, msg) {
  const l = logs();
  l.unshift({ icon, msg, user: currentUser?.fullname || '؟', time: new Date().toISOString() });
  if (l.length > 200) l.pop();
  DB.set('crm_log', l);
}

// ═══════════════════════════════════════
//  THEME
// ═══════════════════════════════════════
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  document.getElementById('themeBtn').textContent = t === 'dark' ? '🌙' : '☀️';
  DB.set('crm_theme', t);
}

function toggleTheme() {
  const cur = DB.get('crm_theme') || 'dark';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
}

// ═══════════════════════════════════════
//  LOGIN / REGISTER
// ═══════════════════════════════════════
function switchTab(t) {
  document.getElementById('loginForm').style.display    = t === 'login'    ? 'flex' : 'none';
  document.getElementById('registerForm').style.display = t === 'register' ? 'flex' : 'none';
  document.querySelectorAll('.ltab').forEach((el, i) => el.classList.toggle('active', (t==='login'&&i===0)||(t==='register'&&i===1)));
}

function doLogin() {
  const u = (document.getElementById('luname').value||'').trim();
  const p = (document.getElementById('lpwd').value||'').trim();
  const found = users().find(x => x.username === u && atob(x.password) === p);
  const err = document.getElementById('loginErr');

  if (!found) { err.classList.add('show'); err.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة'; return; }
  if (found.role === 'blocked') { err.classList.add('show'); err.textContent = 'حسابك موقوف. تواصل مع المشرف'; return; }
  if (found.role === 'pending') { err.classList.add('show'); err.textContent = 'حسابك قيد المراجعة من المشرف'; return; }

  err.classList.remove('show');
  currentUser = found;
  addLog('🔑', `قام ${found.fullname} بتسجيل الدخول`);
  loadApp();
}

function doRegister() {
  const full  = (document.getElementById('rfull').value||'').trim();
  const uname = (document.getElementById('runame').value||'').trim();
  const pwd   = (document.getElementById('rpwd').value||'').trim();
  const err   = document.getElementById('regErr');

  if (!full || !uname || !pwd) { err.textContent = 'جميع الحقول مطلوبة'; err.classList.add('show'); return; }
  if (users().find(x => x.username === uname)) { err.textContent = 'اسم المستخدم مأخوذ'; err.classList.add('show'); return; }

  const rp = regPending();
  if (rp.find(x => x.username === uname)) { err.textContent = 'طلبك قيد الانتظار فعلاً'; err.classList.add('show'); return; }

  rp.push({ id: Date.now().toString(), fullname: full, username: uname, password: btoa(pwd), requestedAt: new Date().toISOString() });
  DB.set('crm_reg_pending', rp);
  err.classList.remove('show');
  toast('✅ تم إرسال طلبك للمشرف، انتظر الموافقة', 'ok');
  switchTab('login');
  ['rfull','runame','rpwd'].forEach(id => document.getElementById(id).value = '');
}

function doLogout() {
  addLog('🚪', `قام ${currentUser?.fullname} بتسجيل الخروج`);
  currentUser = null;
  document.getElementById('app').classList.remove('visible');
  document.getElementById('app').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  ['luname','lpwd'].forEach(id => document.getElementById(id).value = '');
  closeAllModals();
  toast('👋 تم تسجيل الخروج', 'ok');
}

// ═══════════════════════════════════════
//  LOAD APP
// ═══════════════════════════════════════
function loadApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  document.getElementById('app').classList.add('visible');

  // header user info
  document.getElementById('ucAv').textContent   = (currentUser.fullname||'م').charAt(0);
  document.getElementById('ucName').textContent  = currentUser.fullname;
  document.getElementById('ucRole').textContent  = roleLabel(currentUser.role);

  // show pending btn if can approve
  document.getElementById('pendingBtn').style.display = canApprove() ? 'flex' : 'none';

  loadLogo();
  renderTabs();
  render();
  updatePendingBadge();
}

function roleLabel(r) {
  return r === 'admin' ? 'مشرف رئيسي' : r === 'subadmin' ? 'مشرف مساعد' : r === 'blocked' ? 'موقوف' : 'مستخدم';
}

// ═══════════════════════════════════════
//  STATS & TABS
// ═══════════════════════════════════════
function updateStats() {
  const C = customers();
  const f = filtered();
  document.getElementById('sTotal').textContent    = C.length;
  document.getElementById('sRegs').textContent     = regions().length;
  document.getElementById('sFiltered').textContent = f.length;
  document.getElementById('sToday').textContent    = C.filter(c => new Date(c.date).toDateString() === todayStr).length;
}

function renderTabs() {
  const C = customers();
  const R = regions();
  const el = document.getElementById('ftabs');
  el.innerHTML = `<button class="ftab ${activeFilter==='all'?'active':''}" onclick="setF('all')">الكل (${C.length})</button>`;
  R.forEach(r => {
    const n = C.filter(c => c.region === r).length;
    el.innerHTML += `<button class="ftab ${activeFilter===r?'active':''}" onclick="setF(${JSON.stringify(r)})">${esc(r)} (${n})</button>`;
  });
}

function setF(r) { activeFilter = r; renderTabs(); render(); }

// ═══════════════════════════════════════
//  FILTER
// ═══════════════════════════════════════
function filtered() {
  const C = customers();
  const q = (document.getElementById('srch')?.value || '').trim().toLowerCase();
  return C.filter(c => {
    const mr = activeFilter === 'all' || c.region === activeFilter;
    const ms = !q || c.name.toLowerCase().includes(q) || (c.phone||'').includes(q) || (c.notes||'').toLowerCase().includes(q) || (c.region||'').includes(q);
    return mr && ms;
  });
}

// ═══════════════════════════════════════
//  RENDER CUSTOMERS
// ═══════════════════════════════════════
function render() {
  updateStats();
  const list = filtered();
  const grid = document.getElementById('grid');
  if (!list.length) {
    grid.innerHTML = `<div class="empty"><div class="ei">📋</div><h3>لا توجد نتائج</h3><p>جرّب كلمة بحث مختلفة</p></div>`;
    return;
  }
  grid.innerHTML = list.map((c, i) => `
    <div class="card" style="animation-delay:${Math.min(i,15)*0.04}s">
      <div class="ch">
        <div class="av">${esc(c.name.charAt(0))}</div>
        <div class="ci">
          <div class="cn">${esc(c.name)}</div>
          ${c.region ? `<span class="crg">📍 ${esc(c.region)}</span>` : ''}
        </div>
      </div>
      <div class="cd">
        <div class="cdi"><span class="ico">🔗</span><a href="${esc(c.url)}" target="_blank" onclick="event.stopPropagation()">${esc(c.url)}</a></div>
        ${c.phone ? `<div class="cdi"><span class="ico">📞</span><span dir="ltr">${esc(c.phone)}</span></div>` : ''}
      </div>
      ${c.notes ? `<div class="cnotes">📝 ${esc(c.notes)}</div>` : ''}
      ${canEdit() || canDelete() ? `
      <div class="cact">
        ${canEdit() ? `<button class="bedit" onclick="editC('${c.id}')">✏️ تعديل</button>` : ''}
        ${canDelete() ? `<button class="bdel" onclick="delC('${c.id}')">🗑️ حذف</button>` : ''}
      </div>` : ''}
      <div class="card-meta">أضافه: ${esc(c.addedBy||'—')} · ${fmtDate(c.date)}</div>
    </div>`).join('');
}

function fmtDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  return dt.toLocaleDateString('ar-JO', { day:'2-digit', month:'2-digit', year:'numeric' });
}

// ═══════════════════════════════════════
//  ADD / EDIT CUSTOMER
// ═══════════════════════════════════════
function openAdd() {
  if (currentUser.role === 'user') {
    // user mode: show pending note
    document.getElementById('pendingNote').style.display = 'block';
    document.getElementById('saveBtn').textContent = '📤 إرسال الطلب';
  } else {
    document.getElementById('pendingNote').style.display = 'none';
    document.getElementById('saveBtn').textContent = '💾 حفظ';
  }
  editId = null;
  document.getElementById('mTitle').textContent = '➕ إضافة زبون';
  ['fName','fPhone','fUrl','fNotes'].forEach(id => document.getElementById(id).value = '');
  fillRegSel(); document.getElementById('fReg').value = '';
  showM('cModal');
}

function editC(id) {
  if (!canEdit()) { toast('⛔ ليس لديك صلاحية التعديل', 'err'); return; }
  const c = customers().find(x => x.id === id);
  if (!c) return;
  editId = id;
  document.getElementById('mTitle').textContent = '✏️ تعديل الزبون';
  document.getElementById('fName').value  = c.name;
  document.getElementById('fPhone').value = c.phone || '';
  document.getElementById('fUrl').value   = c.url;
  document.getElementById('fNotes').value = c.notes || '';
  document.getElementById('pendingNote').style.display = 'none';
  document.getElementById('saveBtn').textContent = '💾 حفظ';
  fillRegSel(); document.getElementById('fReg').value = c.region || '';
  showM('cModal');
}

function saveC() {
  const name   = document.getElementById('fName').value.trim();
  const phone  = document.getElementById('fPhone').value.trim();
  const url    = document.getElementById('fUrl').value.trim();
  const region = document.getElementById('fReg').value;
  const notes  = document.getElementById('fNotes').value.trim();

  if (!name) { toast('⚠️ أدخل اسم الزبون', 'err'); return; }
  if (!url)  { toast('⚠️ أدخل رابط الموقع', 'err'); return; }

  // Regular user → send to pending
  if (currentUser.role === 'user') {
    const p = pending();
    p.push({ id: Date.now().toString(), name, phone, url, region, notes, requestedBy: currentUser.username, requestedByName: currentUser.fullname, requestedAt: new Date().toISOString() });
    DB.set('crm_pending', p);
    addLog('📤', `${currentUser.fullname} طلب إضافة زبون: ${name}`);
    updatePendingBadge();
    closeCM();
    toast('✅ أُرسل طلبك للمشرف للموافقة', 'ok');
    return;
  }

  // Admin/subadmin
  const C = customers();
  if (editId) {
    const i = C.findIndex(c => c.id === editId);
    if (i > -1) { C[i] = { ...C[i], name, phone, url, region, notes, updatedAt: new Date().toISOString(), updatedBy: currentUser.fullname }; }
    addLog('✏️', `${currentUser.fullname} عدّل بيانات الزبون: ${name}`);
    toast('✅ تم التعديل', 'ok');
  } else {
    C.unshift({ id: Date.now().toString(), name, phone, url, region, notes, date: new Date().toISOString(), addedBy: currentUser.fullname });
    addLog('➕', `${currentUser.fullname} أضاف زبوناً: ${name}`);
    toast('✅ تمت الإضافة', 'ok');
  }
  DB.set('crm_customers', C);
  closeCM(); renderTabs(); render();
}

function delC(id) {
  if (!canDelete()) { toast('⛔ ليس لديك صلاحية الحذف', 'err'); return; }
  const c = customers().find(x => x.id === id);
  if (!confirm(`هل تريد حذف "${c?.name}" نهائياً؟`)) return;
  DB.set('crm_customers', customers().filter(x => x.id !== id));
  addLog('🗑️', `${currentUser.fullname} حذف الزبون: ${c?.name}`);
  renderTabs(); render();
  toast('🗑️ تم الحذف', 'ok');
}

// ═══════════════════════════════════════
//  PENDING REQUESTS
// ═══════════════════════════════════════
function updatePendingBadge() {
  if (!canApprove()) return;
  const total = pending().length + (isAdmin() ? regPending().length : 0);
  document.getElementById('pendingDot').style.display = total > 0 ? 'block' : 'none';
}

function openPending() {
  renderPendingC();
  renderPendingReg();
  document.getElementById('pendingRegWrap').style.display = isAdmin() ? 'block' : 'none';
  showM('pendingModal');
}

function renderPendingC() {
  const p = pending();
  const el = document.getElementById('pendingCList');
  if (!p.length) { el.innerHTML = '<div style="text-align:center;color:var(--text3);padding:16px">لا توجد طلبات معلقة</div>'; return; }
  el.innerHTML = p.map(r => `
    <div class="req-item">
      <div class="req-header">
        <div class="req-user">👤 ${esc(r.requestedByName)}</div>
        <div class="req-time">${fmtDate(r.requestedAt)}</div>
      </div>
      <div class="req-data">
        <strong>الاسم:</strong> ${esc(r.name)}<br>
        ${r.phone ? `<strong>الهاتف:</strong> ${esc(r.phone)}<br>` : ''}
        <strong>الرابط:</strong> ${esc(r.url)}<br>
        ${r.region ? `<strong>المنطقة:</strong> ${esc(r.region)}<br>` : ''}
        ${r.notes ? `<strong>ملاحظات:</strong> ${esc(r.notes)}` : ''}
      </div>
      <div class="req-actions">
        <button class="btn-approve" onclick="approveC('${r.id}')">✅ قبول</button>
        <button class="btn-reject"  onclick="rejectC('${r.id}')">❌ رفض</button>
      </div>
    </div>`).join('');
}

function approveC(id) {
  const p = pending();
  const r = p.find(x => x.id === id);
  if (!r) return;
  const C = customers();
  C.unshift({ id: Date.now().toString(), name: r.name, phone: r.phone, url: r.url, region: r.region, notes: r.notes, date: new Date().toISOString(), addedBy: r.requestedByName + ' (بعد موافقة)' });
  DB.set('crm_customers', C);
  DB.set('crm_pending', p.filter(x => x.id !== id));
  addLog('✅', `${currentUser.fullname} وافق على طلب إضافة: ${r.name}`);
  renderPendingC(); renderTabs(); render(); updatePendingBadge();
  toast('✅ تمت الموافقة وإضافة الزبون', 'ok');
}

function rejectC(id) {
  const p = pending();
  const r = p.find(x => x.id === id);
  DB.set('crm_pending', p.filter(x => x.id !== id));
  addLog('❌', `${currentUser.fullname} رفض طلب إضافة: ${r?.name}`);
  renderPendingC(); updatePendingBadge();
  toast('❌ تم رفض الطلب', 'warn');
}

function renderPendingReg() {
  const rp = regPending();
  const el = document.getElementById('pendingRegList');
  if (!rp.length) { el.innerHTML = '<div style="text-align:center;color:var(--text3);padding:16px">لا توجد طلبات تسجيل</div>'; return; }
  el.innerHTML = rp.map(r => `
    <div class="req-item">
      <div class="req-header">
        <div class="req-user">👤 ${esc(r.fullname)}</div>
        <div class="req-time">${fmtDate(r.requestedAt)}</div>
      </div>
      <div class="req-data"><strong>اسم المستخدم:</strong> ${esc(r.username)}</div>
      <div class="req-actions">
        <button class="btn-approve" onclick="approveReg('${r.id}','user')">✅ قبول كمستخدم</button>
        <button class="btn-approve" style="background:rgba(85,153,255,0.1);color:var(--blue);border-color:rgba(85,153,255,0.25);" onclick="approveReg('${r.id}','subadmin')">⭐ مشرف مساعد</button>
        <button class="btn-reject" onclick="rejectReg('${r.id}')">❌ رفض</button>
      </div>
    </div>`).join('');
}

function approveReg(id, role) {
  const rp = regPending();
  const r  = rp.find(x => x.id === id);
  if (!r) return;
  const U = users();
  U.push({
    id: Date.now().toString(),
    username: r.username,
    password: r.password,
    fullname: r.fullname,
    role,
    createdAt: new Date().toISOString(),
    permissions: role === 'subadmin'
      ? { approve: true, edit: true, delete: false, manageUsers: false, manageRegions: true }
      : { approve: false, edit: false, delete: false, manageUsers: false, manageRegions: false }
  });
  DB.set('crm_users', U);
  DB.set('crm_reg_pending', rp.filter(x => x.id !== id));
  addLog('✅', `${currentUser.fullname} وافق على تسجيل ${r.fullname} كـ ${roleLabel(role)}`);
  renderPendingReg(); updatePendingBadge();
  toast(`✅ تم تفعيل حساب ${r.fullname}`, 'ok');
}

function rejectReg(id) {
  const rp = regPending();
  const r  = rp.find(x => x.id === id);
  DB.set('crm_reg_pending', rp.filter(x => x.id !== id));
  addLog('❌', `${currentUser.fullname} رفض طلب تسجيل: ${r?.fullname}`);
  renderPendingReg(); updatePendingBadge();
  toast('❌ تم رفض طلب التسجيل', 'warn');
}

// ═══════════════════════════════════════
//  USER MENU & MANAGEMENT
// ═══════════════════════════════════════
function openUserMenu() {
  document.getElementById('umAv').textContent   = currentUser.fullname.charAt(0);
  document.getElementById('umName').textContent = currentUser.fullname;
  document.getElementById('umMeta').innerHTML   = `
    <span class="badge ${currentUser.role==='admin'?'badge-admin':currentUser.role==='subadmin'?'badge-sub':'badge-user'}">${roleLabel(currentUser.role)}</span>
    &nbsp; انضم: ${fmtDate(currentUser.createdAt)}`;

  const adminMenu = document.getElementById('adminMenuItems');
  adminMenu.innerHTML = '';
  if (isAdmin() || isSubAdmin()) {
    if (canApprove()) adminMenu.innerHTML += `<button class="btn-sm" style="width:100%;text-align:right;padding:13px 16px;" onclick="closeM('userMenuModal');openPending()">📥 الطلبات المعلقة</button>`;
    if (canManageRegions()) adminMenu.innerHTML += `<button class="btn-sm" style="width:100%;text-align:right;padding:13px 16px;" onclick="closeM('userMenuModal');openRegMgr()">🗂️ إدارة التصنيفات</button>`;
    adminMenu.innerHTML += `<button class="btn-sm" style="width:100%;text-align:right;padding:13px 16px;" onclick="closeM('userMenuModal');openLog()">📋 سجل النشاط</button>`;
    if (canManageUsers()) adminMenu.innerHTML += `<button class="btn-sm" style="width:100%;text-align:right;padding:13px 16px;" onclick="closeM('userMenuModal');openUsers()">👥 إدارة المستخدمين</button>`;
  }
  showM('userMenuModal');
}

function openUsers() {
  if (!canManageUsers()) { toast('⛔ مشرف رئيسي فقط', 'err'); return; }
  renderUsersList();
  showM('usersModal');
}

function renderUsersList() {
  const U = users().filter(u => u.id !== 'admin_root' || currentUser.id === 'admin_root');
  const el = document.getElementById('usersList');
  el.innerHTML = U.map(u => {
    const isMe = u.id === currentUser.id;
    const isRoot = u.id === 'admin_root';
    return `
    <div class="user-item">
      <div class="ui-av">${u.fullname.charAt(0)}</div>
      <div class="ui-info">
        <div class="ui-name">${esc(u.fullname)} ${isMe?'<span style="font-size:11px;color:var(--text3)">(أنت)</span>':''}</div>
        <div class="ui-meta">${esc(u.username)} · ${fmtDate(u.createdAt)}</div>
      </div>
      <div class="ui-actions">
        <span class="badge ${u.role==='admin'?'badge-admin':u.role==='subadmin'?'badge-sub':u.role==='blocked'?'badge-blocked':'badge-user'}">${roleLabel(u.role)}</span>
        ${!isRoot && !isMe ? `
          ${u.role !== 'subadmin' ? `<button class="btn-sm" onclick="promoteUser('${u.id}','subadmin')" title="ترقية لمشرف مساعد" style="padding:6px 10px;font-size:12px;">⭐</button>` : `<button class="btn-sm" onclick="promoteUser('${u.id}','user')" title="تخفيض لمستخدم" style="padding:6px 10px;font-size:12px;">👤</button>`}
          ${u.role !== 'blocked' ? `<button class="btn-sm" onclick="blockUser('${u.id}')" title="حظر" style="padding:6px 10px;font-size:12px;color:var(--red);">🚫</button>` : `<button class="btn-sm" onclick="unblockUser('${u.id}')" title="فك الحظر" style="padding:6px 10px;font-size:12px;color:var(--green);">✅</button>`}
          <button class="btn-sm" onclick="removeUser('${u.id}')" title="حذف" style="padding:6px 10px;font-size:12px;color:var(--red);">🗑️</button>
        ` : ''}
      </div>
    </div>`;
  }).join('');
}

function promoteUser(id, role) {
  const U = users();
  const u = U.find(x => x.id === id);
  if (!u) return;
  // Set permissions based on role
  if (role === 'subadmin') {
    u.permissions = { approve: true, edit: true, delete: false, manageUsers: false, manageRegions: true };
  } else {
    u.permissions = { approve: false, edit: false, delete: false, manageUsers: false, manageRegions: false };
  }
  u.role = role;
  DB.set('crm_users', U);
  addLog('⭐', `${currentUser.fullname} غيّر دور ${u.fullname} إلى ${roleLabel(role)}`);
  renderUsersList();
  toast(`✅ تم تغيير الدور إلى ${roleLabel(role)}`, 'ok');
}

function blockUser(id) {
  const U = users();
  const u = U.find(x => x.id === id);
  if (!u) return;
  u.role = 'blocked';
  DB.set('crm_users', U);
  addLog('🚫', `${currentUser.fullname} أوقف حساب ${u.fullname}`);
  renderUsersList();
  toast('🚫 تم إيقاف الحساب', 'warn');
}

function unblockUser(id) {
  const U = users();
  const u = U.find(x => x.id === id);
  if (!u) return;
  u.role = 'user';
  DB.set('crm_users', U);
  addLog('✅', `${currentUser.fullname} فعّل حساب ${u.fullname}`);
  renderUsersList();
  toast('✅ تم تفعيل الحساب', 'ok');
}

function removeUser(id) {
  if (!confirm('هل تريد حذف هذا المستخدم نهائياً؟')) return;
  const U = users();
  const u = U.find(x => x.id === id);
  DB.set('crm_users', U.filter(x => x.id !== id));
  addLog('🗑️', `${currentUser.fullname} حذف المستخدم ${u?.fullname}`);
  renderUsersList();
  toast('🗑️ تم حذف المستخدم', 'ok');
}

// ═══════════════════════════════════════
//  SECURITY: CHANGE USERNAME / PASSWORD
// ═══════════════════════════════════════
function openSecurity() { showM('secModal'); }

function changeUsername() {
  const curU = document.getElementById('secCurrentU').value.trim();
  const newU = document.getElementById('secNewU').value.trim();
  const pwd  = document.getElementById('secPwdU').value.trim();

  if (!curU || !newU || !pwd) { toast('⚠️ أكمل جميع الحقول', 'err'); return; }
  if (curU !== currentUser.username) { toast('❌ اسم المستخدم الحالي غير صحيح', 'err'); return; }
  if (atob(currentUser.password) !== pwd) { toast('❌ كلمة المرور غير صحيحة', 'err'); return; }
  if (users().find(u => u.username === newU && u.id !== currentUser.id)) { toast('❌ الاسم مأخوذ', 'err'); return; }

  const U = users();
  const i = U.findIndex(u => u.id === currentUser.id);
  U[i].username = newU;
  DB.set('crm_users', U);
  currentUser = U[i];
  addLog('🔐', `${currentUser.fullname} غيّر اسم المستخدم`);
  ['secCurrentU','secNewU','secPwdU'].forEach(id => document.getElementById(id).value = '');
  toast('✅ تم تغيير اسم المستخدم', 'ok');
}

function changePassword() {
  const oldP  = document.getElementById('secOldP').value.trim();
  const newP  = document.getElementById('secNewP').value.trim();
  const confP = document.getElementById('secConfP').value.trim();

  if (!oldP || !newP || !confP) { toast('⚠️ أكمل جميع الحقول', 'err'); return; }
  if (atob(currentUser.password) !== oldP) { toast('❌ كلمة المرور الحالية غير صحيحة', 'err'); return; }
  if (newP !== confP) { toast('❌ كلمتا المرور الجديدتان غير متطابقتين', 'err'); return; }
  if (newP.length < 6) { toast('⚠️ كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'err'); return; }

  const U = users();
  const i = U.findIndex(u => u.id === currentUser.id);
  U[i].password = btoa(newP);
  DB.set('crm_users', U);
  currentUser = U[i];
  addLog('🔑', `${currentUser.fullname} غيّر كلمة مروره`);
  ['secOldP','secNewP','secConfP'].forEach(id => document.getElementById(id).value = '');
  toast('✅ تم تغيير كلمة المرور', 'ok');
}

// ═══════════════════════════════════════
//  ACTIVITY LOG
// ═══════════════════════════════════════
function openLog() {
  const el = document.getElementById('logList');
  const L = logs();
  if (!L.length) { el.innerHTML = '<div style="text-align:center;color:var(--text3);padding:30px">لا يوجد نشاط بعد</div>'; }
  else el.innerHTML = L.map(l => `
    <div class="log-item">
      <div class="log-icon">${l.icon||'📌'}</div>
      <div class="log-info">
        <div class="log-msg">${esc(l.msg)}</div>
        <div class="log-time">${fmtDate(l.time)} · ${esc(l.user)}</div>
      </div>
    </div>`).join('');
  showM('logModal');
}

// ═══════════════════════════════════════
//  REGION MANAGER
// ═══════════════════════════════════════
function openRegMgr() {
  if (!canManageRegions()) { toast('⛔ ليس لديك صلاحية', 'err'); return; }
  renderRL();
  showM('rModal');
}

function renderRL() {
  const R = regions();
  const C = customers();
  const el = document.getElementById('rList');
  if (!R.length) { el.innerHTML = '<div style="text-align:center;color:var(--text3);padding:16px">لا توجد تصنيفات</div>'; return; }
  el.innerHTML = R.map(r => {
    const n = C.filter(c => c.region === r).length;
    return `<div class="ri">
      <span class="rn">📍 ${esc(r)}</span>
      <span class="rc">${n} زبون</span>
      <button class="bre" onclick="editReg(${JSON.stringify(r)})" title="تعديل">✏️</button>
      <button class="brd" onclick="delReg(${JSON.stringify(r)})" title="حذف">🗑️</button>
    </div>`;
  }).join('');
}

function addReg() {
  const n = document.getElementById('nri').value.trim();
  if (!n) { toast('⚠️ أدخل اسم المنطقة', 'err'); return; }
  const R = regions();
  if (R.includes(n)) { toast('⚠️ المنطقة موجودة', 'err'); return; }
  R.push(n);
  DB.set('crm_regions', R);
  document.getElementById('nri').value = '';
  addLog('🗂️', `${currentUser.fullname} أضاف منطقة: ${n}`);
  renderRL(); renderTabs();
  toast('✅ تمت الإضافة', 'ok');
}

function editReg(old) {
  const nw = prompt('اسم المنطقة الجديد:', old);
  if (!nw || nw.trim() === old) return;
  const R = regions();
  if (R.includes(nw.trim())) { toast('⚠️ المنطقة موجودة', 'err'); return; }
  R[R.indexOf(old)] = nw.trim();
  DB.set('crm_regions', R);
  const C = customers(); C.forEach(c => { if (c.region === old) c.region = nw.trim(); }); DB.set('crm_customers', C);
  addLog('✏️', `${currentUser.fullname} عدّل اسم منطقة: ${old} ← ${nw.trim()}`);
  renderRL(); renderTabs(); render();
  toast('✅ تم التعديل', 'ok');
}

function delReg(r) {
  const n = customers().filter(c => c.region === r).length;
  if (!confirm(n > 0 ? `المنطقة تحتوي ${n} زبون. هل تريد الحذف؟` : `حذف منطقة "${r}"؟`)) return;
  DB.set('crm_regions', regions().filter(x => x !== r));
  const C = customers(); C.forEach(c => { if (c.region === r) c.region = ''; }); DB.set('crm_customers', C);
  if (activeFilter === r) activeFilter = 'all';
  addLog('🗑️', `${currentUser.fullname} حذف منطقة: ${r}`);
  renderRL(); renderTabs(); render();
  toast('🗑️ تم الحذف', 'ok');
}

// ═══════════════════════════════════════
//  SETTINGS / LOGO
// ═══════════════════════════════════════
function openSettings() { showM('settingsModal'); }

function upLogo(e) {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = ev => {
    localStorage.setItem('crm_logo', ev.target.result);
    loadLogo();
    toast('✅ تم رفع الشعار', 'ok');
  };
  rd.readAsDataURL(f);
}

function loadLogo() {
  const d = localStorage.getItem('crm_logo');
  if (d) {
    document.getElementById('brandLogo').innerHTML = `<img src="${d}" style="width:100%;height:100%;object-fit:contain;border-radius:8px;">`;
    document.getElementById('logoWrap').innerHTML  = `<img src="${d}" style="max-height:70px;max-width:120px;object-fit:contain;border-radius:8px;margin-bottom:8px;">`;
  }
}

// ═══════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════
function fillRegSel() {
  const s = document.getElementById('fReg');
  s.innerHTML = '<option value="">— اختر المنطقة —</option>';
  regions().forEach(r => { const o = document.createElement('option'); o.value = r; o.textContent = r; s.appendChild(o); });
}

function quickReg() {
  const n = prompt('اسم المنطقة الجديدة:');
  if (n && n.trim() && !regions().includes(n.trim())) {
    const R = regions(); R.push(n.trim()); DB.set('crm_regions', R);
    fillRegSel(); document.getElementById('fReg').value = n.trim();
    renderTabs(); toast('✅ تمت إضافة المنطقة', 'ok');
  }
}

function toggleView() {
  listMode = !listMode;
  document.getElementById('grid').style.gridTemplateColumns = listMode ? '1fr' : '';
  document.getElementById('vbtn').textContent = listMode ? '⊞' : '☰';
}

function esc(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// MODAL HELPERS
function showM(id)  { document.getElementById(id)?.classList.add('show'); }
function closeM(id) { document.getElementById(id)?.classList.remove('show'); }
function closeAllModals() { document.querySelectorAll('.ov').forEach(el => el.classList.remove('show')); }
function closeCM() { closeM('cModal'); editId = null; }

// Overlay click to close
document.querySelectorAll('.ov').forEach(o => {
  o.addEventListener('click', e => { if (e.target === o) o.classList.remove('show'); });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAllModals(); });

// ═══════════════════════════════════════
//  TOAST
// ═══════════════════════════════════════
function toast(msg, type = '') {
  const wrap = document.getElementById('toastWrap');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3000);
}

// ═══════════════════════════════════════
//  BOOT
// ═══════════════════════════════════════
initData();
applyTheme(DB.get('crm_theme') || 'dark');

// Quick region add enter key
document.addEventListener('keydown', e => {
  if (e.target.id === 'nri' && e.key === 'Enter') addReg();
});

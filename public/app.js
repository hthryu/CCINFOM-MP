// ============================================================
// Sulyap front end (mock data only, no backend yet)
//
// Sections:
//   1. Constants and mock data   (users, payments, tickets)
//   2. App state
//   3. Small helpers             (toast, modal, form fields...)
//   4. Rendering shell           (sidebar + page switching)
//   5. Auth                      (log in, sign up)
//   6. Profile and matches
//   7. Tickets, finances, premium
//   8. Admin dashboard
//
// When you add a real backend, replace the `users`, `payments`
// and `tickets` arrays with API calls.
// ============================================================

"use strict";


// ============================================================
// 1. CONSTANTS AND MOCK RECORDS
// ============================================================

// Dropdown choices
const ORIENTATIONS = ['Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual'];
const SCHOOLS = ['DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS'];
const SPORTS = ['Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis' ,'Swimming', 'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others'];
const HOBBIES = ['Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music', 'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others'];
const FAMILY_PREFS = ['No Children', 'Want Children', 'Undecided', 'Fur Parent'];
const GOALS = ['Long-term', 'Casual', 'Any'];
const PAYMENT_METHODS = ['Credit Card', 'Debit Card', 'E-Wallet', 'Online'];
const REPORT_CATEGORIES = ['Abuse/Harrasment', 'Sexual Harassment', 'Inappropriate Name', 'Racism/Sexism', 'Other'];

const PREMIUM_PRICE = 299.00;
const BASIC_MATCH_LIMIT = 3;
const TODAY = new Date().toLocaleDateString(); // formats date based on user's browser locale

// Fixed options used by the admin "Update" form
const FIELD_OPTIONS = {
  orientation: ORIENTATIONS,
  prefSchool: SCHOOLS,
  sport: SPORTS,
  hobby: HOBBIES,
  family: FAMILY_PREFS,
  goal: GOALS,
  method: PAYMENT_METHODS,
  category: REPORT_CATEGORIES,
  accountStatus: ['Active', 'Inactive', 'On-hold', 'Banned'],
  access: ['User', 'Admin'],
  action: ['Pending', 'Warning', 'Suspended', 'Dismissed', 'Banned'],
};

// Builds one user object. Argument order matches the seed rows below.
function makeUser(id, name, birthYear, gender, school, email,
                  orientation, prefSchool, sport, hobby, family, goal,
                  isPremium = false, access = 'User') {
  return {
    id, name, birthYear, gender, school, email,
    orientation, prefSchool, sport, hobby, family, goal,
    isPremium, access,
    accountStatus: 'Active',
    updatedDate: new Date().toISOString().slice(0, 10),
  };
}

let lastId = 1234560;
function nextId() {
  lastId += 1;
  return lastId;
}

// id, name, year, gender, school, email, orientation, prefSchool, sport, hobby, family, goal, premium?, access?
const users = [
  makeUser(10000001, 'DLSUbae', 2007, 'F', 'DLSU', 'you@dlsu.edu.ph', 'Straight', 'DLSU', 'Pickleball', 'Shopping', 'Fur Parent', 'Long-term'),
  makeUser(10000002, 'rizzzal', 2007, 'M', 'DLSU', 'rizzal@dlsu.edu.ph', 'Straight', 'DLSU', 'Pickleball', 'Shopping', 'Fur Parent', 'Long-term', true),
  makeUser(10000003, 'typeKita', 2006, 'M', 'ADMU', 'tk@ateneo.edu', 'Straight', 'DLSU', 'Basketball', 'Shopping', 'Open', 'Long-term'),
  makeUser(10000004, 'unilove', 2007, 'M', 'DLSU', 'uni@dlsu.edu.ph', 'Straight', 'ADMU', 'Pickleball', 'Gaming', 'Fur Parent', 'Short-term', true),
  makeUser(1005, 'sulyAPP', 2005, 'M', 'UP', 'suly@up.edu.ph', 'Bisexual', 'DLSU', 'Volleyball', 'Reading', 'No Kids', 'Friendship'),
  makeUser(1006, 'sir OLI <3333', 2006, 'M', 'ADMU', 'oli@ateneo.edu', 'Straight', 'DLSU', 'Swimming', 'Travel', 'Wants Kids', 'Unsure'),
  makeUser(1007, 'big4onle', 2005, 'M', 'UST', 'big4@ust.edu.ph', 'Straight', 'UP', 'Badminton', 'Cooking', 'Open', 'Short-term'),
  makeUser(1008, 'rizzearch', 2006, 'M', 'DLSU', 'rz@dlsu.edu.ph', 'Straight', 'DLSU', 'Pickleball', 'Gaming', 'Fur Parent', 'Long-term'),
  makeUser(1, 'Admin Bea', 2000, 'F', 'DLSU', 'admin@sulyap.ph', 'Straight', 'DLSU', 'Swimming', 'Reading', 'Open', 'Unsure', true, 'Admin'),
];

const payments = [
  { id: nextId(), userId: 1002, amount: 759, method: 'Gcash', status: 'Paid', purpose: 'Premium', date: '2026-11-03' },
  { id: nextId(), userId: 1004, amount: 759, method: 'Visa', status: 'Paid', purpose: 'Premium', date: '2026-11-12' },
  { id: nextId(), userId: 1005, amount: 759, method: 'Maya', status: 'Pending', purpose: 'Premium', date: '2026-11-18' },
  { id: nextId(), userId: 1007, amount: 759, method: 'Bank Transfer', status: 'Failed', purpose: 'Premium', date: '2026-10-27' },
  { id: nextId(), userId: 1001, amount: 759, method: 'Mastercard', status: 'Refunded', purpose: 'Premium', date: '2026-10-05' },
];

const tickets = [
  { id: nextId(), reporterId: 1001, reportedId: 1006, category: 'Abuse/Harrasment', reason: 'Sent unwanted messages after I unmatched.', status: 'Open', date: '2026-11-20 14:30:00', resolvedDate: null, action: null },
  { id: nextId(), reporterId: 1004, reportedId: 1007, category: 'Inappropriate Name', reason: 'Photos look stolen from another account.', status: 'Resolved', date: '2026-11-09 10:15:00', resolvedDate: '2026-11-09 11:30:00', action: 'Account suspended due to a fake profile.' },
  { id: nextId(), reporterId: 1003, reportedId: 1005, category: 'Other', reason: 'Keeps promoting an external page.', status: 'Resolved', date: '2026-10-30 09:00:00', resolvedDate: '2026-10-30 09:45:00', action: 'A warning was issued to the reported user.' }
];


// ============================================================
// 2. APP STATE
// ============================================================

const state = {
  user: null,              // the logged-in user object
  page: 'home',            // home | matches | tickets | finances | premium | admin
  authMode: 'login',       // login | signup1 | signup2
  signupDraft: {},         // step 1 answers while signing up
  matches: null,           // null until "Generate matches" is clicked
  matchYearFilter: '',
  matchUpdatedYear: '',
  payMethod: 'Credit Card',
  adminTab: 'profiles',
  reportTab: 'monthly',
  reportGenerated: {},
  adminFilters: {},        // { tabName: { column: value } }
  reportMonth: '2026-11',
  incidentFilter: { userId: '', year: '', month: '', day: '' },
};


// ============================================================
// 3. SMALL HELPERS
// ============================================================

const $ = (selector) => document.querySelector(selector);
const valueOf = (id) => document.getElementById(id).value;
const nameOf = (userId) => (users.find((u) => u.id === userId) || { name: 'deleted user' }).name;

// Stops user-typed text from being read as HTML (e.g. the name "sir OLI <3333")
function escapeHtml(text) {
  const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return String(text).replace(/[&<>"]/g, (char) => replacements[char]);
}

// Simple 24x24 line icons for the sidebar
const ICON_PATHS = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  heart: 'M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z',
  ticket: 'M3 8a2 2 0 0 0 0 8v2h18v-2a2 2 0 0 1 0-8V6H3zM13 6v12',
  wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-3v3M17 14h2',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  reports: 'M4 19V5m0 14h17M8 16v-4m5 4V7m5 9V3',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24"><path d="${ICON_PATHS[name]}"/></svg>`;
}

const LOGO_HTML = `
  <div class="logo">
    <img src="CCINFOM LOGO.svg" alt="Sulyap">
  </div>`;

// Small message at the bottom of the screen
function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// Pop-up window. Clicking the dark backdrop closes it.
function openModal(html, extraClass = '') {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'ov';
  overlay.id = 'ov';
  overlay.onclick = (event) => {
    if (event.target === overlay) closeModal();
  };
  overlay.innerHTML = `<div class="md ${extraClass}">${html}</div>`;
  document.body.appendChild(overlay);
}

function closeModal() {
  const overlay = $('#ov');
  if (overlay) overlay.remove();
}

// Form inputs
function textField(label, id, type = 'text', value = '') {
  return `
    <label class="f">
      <span>${label}</span>
      <input id="${id}" type="${type}" value="${escapeHtml(value)}">
    </label>`;
}

function selectField(label, id, options, selected) {
  const optionTags = options
    .map((opt) => `<option ${opt === selected ? 'selected' : ''}>${escapeHtml(opt)}</option>`)
    .join('');
  return `
    <label class="f">
      <span>${label}</span>
      <select id="${id}">${optionTags}</select>
    </label>`;
}

// Colored circle with the first letter of the name
function avatar(user, sizeClass = '') {
  const hue = (user.id * 47) % 360;
  return `
    <div class="av ${sizeClass}" style="background:linear-gradient(135deg,hsl(${hue} 90% 62%),var(--pk))">
      ${escapeHtml(user.name[0].toUpperCase())}
    </div>`;
}

// "F · 2007 · DLSU"
function metaLine(user) {
  return `${user.gender} · ${user.birthYear} · ${user.school}`;
}

// Which badge color to use for a status word
function statusClass(status) {
  const classes = {
    Paid: 'ok', Resolved: 'ok', Active: 'ok',
    Open: 'warn', Pending: 'warn', Refunded: 'warn',
    Failed: 'err', Banned: 'err', Suspended: 'err',
  };
  return classes[status] || '';
}

// Compatibility score from 1 to 5 based on how many interests line up
function computeScore(me, other) {
  const checks = [
    other.school === me.prefSchool,
    me.school === other.prefSchool,
    me.sport === other.sport,
    me.hobby === other.hobby,
    me.family === other.family,
    me.goal === other.goal,
  ];
  const hits = checks.filter(Boolean).length;
  const raw = Math.round(1 + 0.8 * hits * 1.2);
  return Math.max(1, Math.min(5, raw));
}

// ---------- Light / dark mode ----------
// The site follows the device setting until the user flips the switch.
// Their choice is saved in the browser and sets data-theme on <html>.
function currentTheme() {
  const chosen = document.documentElement.dataset.theme;
  if (chosen) return chosen;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch (error) {
    // Storage can be blocked. The switch still works for this visit.
  }
  document.querySelectorAll('.theme-row').forEach((row) => {
    row.classList.toggle('on', theme === 'light');
    row.setAttribute('aria-pressed', theme === 'light');
  });
}

// Switches theme with a wipe: the new theme slides in over the old one.
// Going to light wipes left to right, going to dark wipes right to left.
// Browsers without View Transitions (or with reduced motion on) just switch instantly.
function toggleTheme() {
  const nextTheme = currentTheme() === 'light' ? 'dark' : 'light';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!document.startViewTransition || reduceMotion) {
    setTheme(nextTheme);
    return;
  }

  const hiddenStart = nextTheme === 'light' ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)';
  const transition = document.startViewTransition(() => setTheme(nextTheme));

  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [hiddenStart, 'inset(0 0 0 0)'] },
      {
        duration: 800,
        easing: 'cubic-bezier(.65, 0, .35, 1)',
        pseudoElement: '::view-transition-new(root)',
      }
    );
  });
}

function loadSavedTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (error) {
    // No saved theme available. Fall back to the device setting.
  }
}

// The switch itself. On = light mode.
function themeSwitch() {
  const isLight = currentTheme() === 'light';
  return `
    <button class="theme-row ${isLight ? 'on' : ''}" onclick="toggleTheme()"
            aria-pressed="${isLight}" title="Light mode">
      <span class="lbl">Light mode</span>
      <span class="track"><span class="knob"></span></span>
    </button>`;
}

// Heart confetti when someone buys Premium
function launchConfetti() {
  const emojis = ['💗', '💖', '✨', '💘'];
  for (let i = 0; i < 40; i++) {
    const piece = document.createElement('div');
    piece.className = 'cf';
    piece.textContent = emojis[i % emojis.length];
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.fontSize = `${16 + Math.random() * 24}px`;
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 3200);
  }
}


// ============================================================
// 4. RENDERING SHELL
// ============================================================

const NAV_ITEMS = [
  { page: 'home', icon: 'home', label: 'Profile' },
  { page: 'matches', icon: 'heart', label: 'Matches' },
  { page: 'tickets', icon: 'ticket', label: 'Tickets' },
  { page: 'finances', icon: 'wallet', label: 'Finances' },
  { page: 'admin', icon: 'shield', label: 'Dashboard' },
  { page: 'reports', icon: 'reports', label: 'Reports' },
];

// Draws the whole screen. Call this again after any state change.
function render() {
  if (!state.user) {
    renderAuth();
    return;
  }

  const me = state.user;
  const isAdmin = me.access === 'Admin';

  // Admins see Profile, Dashboard, and Reports.
  // Regular users never see admin pages.
  const navItems = NAV_ITEMS.filter((item) => {
    return isAdmin
      ? ['admin', 'reports'].includes(item.page)
      : !['admin', 'reports'].includes(item.page);
  });

  const navButtons = navItems.map((item) => `
    <button class="nav ${state.page === item.page ? 'on' : ''}" onclick="goTo('${item.page}')">
      ${icon(item.icon)}<span>${item.label}</span>
    </button>`).join('');

  const premiumButton = (!me.isPremium && !isAdmin)
    ? `<button class="cta" style="margin:10px 6px" onclick="goTo('premium')">Go Premium</button>`
    : '';

  const planLabel = isAdmin ? 'Admin' : (me.isPremium ? 'Premium' : 'Basic');

  $('#root').innerHTML = `
    <div class="app ${state.user?.access === 'Admin' ? 'admin' : ''}">
      <aside class="side">
        ${LOGO_HTML}
        ${navButtons}
        ${premiumButton}
        ${themeSwitch()}
        <button class="chip-me" onclick="openAccountMenu()">
          ${avatar(me)}
          <div>
            <b>${escapeHtml(me.name)}</b>
            <div class="mut" style="font-size:13px">${planLabel}</div>
          </div>
        </button>
      </aside>

      <main class="main" id="main">
        <div class="view">${renderCurrentPage()}</div>
      </main>

      <aside class="right">${renderRightColumn()}</aside>
    </div>`;
}

function renderCurrentPage() {
  const pages = {
    home: renderHome,
    matches: renderMatches,
    tickets: renderTickets,
    finances: renderFinances,
    premium: renderPremium,
    admin: renderAdmin,
    reports: renderReports,
  };
  return pages[state.page]();
}

function goTo(page) {
  state.page = page;
  render();
  window.scrollTo(0, 0);
}

function renderRightColumn() {
  const me = state.user;
  const showUpsell = !me.isPremium && me.access !== 'Admin';

  const upsell = showUpsell ? `
    <div class="card" style="--i:0">
      <h3 style="margin:0 0 6px">Go Premium</h3>
      <div class="mut">Unlimited matches, see who liked you and get seen first.</div>
      <div class="price" style="font-size:30px">₱${PREMIUM_PRICE}</div>
      <button class="cta" onclick="goTo('premium')">Upgrade for life</button>
    </div>` : '';

  return `${upsell}`;
}

// Small menu opened from the name chip at the bottom of the sidebar
function openAccountMenu() {
  openModal(`
    <h3>${escapeHtml(state.user.name)}</h3>
    <div class="acts" style="justify-content:stretch;flex-direction:column">
      <button class="ghost" onclick="openPasswordModal()">Change password</button>
      ${state.user.access !== 'Admin' ? `
        <button class="ghost" onclick="openInterestsModal()">Update interests</button>
      ` : ''}
      <button class="ghost bad" onclick="logOut()">Log out</button>
    </div>`);
}

function logOut() {
  closeModal();
  state.user = null;
  state.authMode = 'login';
  render();
}


// ============================================================
// 5. AUTH (log in + 2-step sign up)
// ============================================================

function renderAuth() {
  // Floating hearts in the pink panel
  let hearts = '';
  for (let i = 0; i < 16; i++) {
    const size = 20 + Math.random() * 50;
    const left = Math.random() * 100;
    const duration = 8 + Math.random() * 10;
    const delay = Math.random() * 14;
    hearts += `
      <svg class="hh" viewBox="0 0 24 24" width="${size}"
           style="left:${left}%;animation-duration:${duration}s;animation-delay:-${delay}s;fill:#fff">
        <path d="${ICON_PATHS.heart}"/>
      </svg>`;
  }

  $('#root').innerHTML = `
    <div class="auth">
      <div class="hero">
        ${hearts}
        ${LOGO_HTML}
        <h1>meet your<br>no. 1</h1>
        <p>A campus-first compatibility dating app for Manila college students.
           Share your interests and find people who actually get you.</p>
      </div>
      <div class="panel">
        ${themeSwitch()}
        <div class="box">${renderAuthForm()}</div>
      </div>
    </div>`;
}

function setAuthMode(mode) {
  state.authMode = mode;
  renderAuth();
}

function renderAuthForm() {
  const draft = state.signupDraft;

  if (state.authMode === 'login') {
    return `
      <h2>Log in</h2>
      <p class="mut">Welcome back to Sulyap.</p>
      ${textField('Email', 'email', 'email')}
      ${textField('Password', 'password', 'password')}
      <button class="cta" onclick="handleLogin()">Log in</button>
      <p class="mut">No account? <button class="lnk" onclick="setAuthMode('signup1')">Create a new account</button></p>
      <p class="mut" style="font-size:13px">
        Demo: you@dlsu.edu.ph (user) or admin@sulyap.ph (admin), any password.
      </p>`;
  }

  if (state.authMode === 'signup1') {
    return `
      <h2>Join Sulyap</h2>
      <p class="mut">Input your account details.</p>
      ${textField('Email', 'email', 'email', draft.email || '')}
      ${textField('Password', 'password', 'password')}
      ${textField('Display name', 'displayName', 'text', draft.name || '')}
      <div class="g2">
        ${textField('Birth year', 'birthYear', 'number', draft.birthYear || 2005)}
        ${selectField('Gender', 'gender', ['Male', 'Female', 'Non-binary'], draft.gender)}
      </div>
      ${selectField('School', 'school', SCHOOLS, draft.school)}
      <label style="display:flex;gap:8px;margin-bottom:12px">
        <input type="checkbox" id="asAdmin" ${draft.asAdmin ? 'checked' : ''}> Sign up as admin
      </label>
      <button class="cta" onclick="handleSignupStep1()">Continue</button>
      <p class="mut">Have an account? <button class="lnk" onclick="setAuthMode('login')">Log in</button></p>`;
  }

  // signup2
  return `
    <h2>Select your interests</h2>
    <p class="mut">Note: These will be used to generate matches.</p>
    <div class="g2">
      ${selectField('Sexual orientation', 'orientation', ORIENTATIONS)}
      ${selectField('Preferred school', 'prefSchool', SCHOOLS)}
      ${selectField('Main sport', 'sport', SPORTS)}
      ${selectField('Main hobby', 'hobby', HOBBIES)}
      ${selectField('Family preferences', 'family', FAMILY_PREFS)}
      ${selectField('Relationship goals', 'goal', GOALS)}
    </div>
    <button class="cta" onclick="handleSignupDone()">Create account</button>
    <p><button class="lnk" onclick="setAuthMode('signup1')">Back</button></p>`;
}

function handleLogin() {
  const email = valueOf('email').trim().toLowerCase();
  const found = users.find((u) => u.email === email);

  // Mock login: any non-empty password works
  if (!found || !valueOf('password')) {
    toast('Check your email and password');
    return;
  }
  if (found.accountStatus !== 'Active') {
    toast(`This account is ${found.accountStatus.toLowerCase()}`);
    return;
  }

  state.user = found;
  state.page = found.access === 'Admin' ? 'admin' : 'home';
  render();
}

function handleSignupStep1() {
  const email = valueOf('email').trim().toLowerCase();
  const name = valueOf('displayName').trim();

  if (!email.includes('@') || valueOf('password').length < 6 || !name) {
    toast('Add a valid email, a 6+ character password and a name');
    return;
  }
  if (users.some((u) => u.email === email)) {
    toast('That email is already registered');
    return;
  }

  state.signupDraft = {
    email,
    name,
    birthYear: Number(valueOf('birthYear')),
    gender: valueOf('gender'),
    school: valueOf('school'),
    asAdmin: $('#asAdmin').checked,
  };

  if (state.signupDraft.asAdmin) {
    handleSignupDone();
    return;
  }

  setAuthMode('signup2');
}

function handleSignupDone() {
  const d = state.signupDraft;

  const newUser = makeUser(
    Date.now() % 100000 + 2000,
    d.name,
    d.birthYear,
    d.gender,
    d.school,
    d.email,
    d.asAdmin ? null : valueOf('orientation'),
    d.asAdmin ? null : valueOf('prefSchool'),
    d.asAdmin ? null : valueOf('sport'),
    d.asAdmin ? null : valueOf('hobby'),
    d.asAdmin ? null : valueOf('family'),
    d.asAdmin ? null : valueOf('goal'),
    false,
    d.asAdmin ? 'Admin' : 'User'
  );

  users.push(newUser);
  state.user = newUser;
  state.matches = null;
  state.page = d.asAdmin ? 'admin' : 'home';
  render();
  toast('Welcome to Sulyap');
}

// ============================================================
// 6. PROFILE AND MATCHES
// ============================================================

// Profile header card. `isOwn` decides which buttons show.
function renderProfileCard(user, isOwn) {
  const tags = [
    user.orientation,
    `${user.prefSchool} preferred`,
    user.sport,
    user.hobby,
    user.family,
    user.goal,
  ].map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('');

  const badgeText = user.access === 'Admin' ? 'Admin' : (user.isPremium ? 'Premium' : 'Basic');

const buttons = isOwn
    ? `${state.user.access !== 'Admin' ? `<button class="ghost" onclick="openInterestsModal()">Update interests</button>` : ''}
      <button class="ghost" onclick="openPasswordModal()">Change password</button>`
    : `<button class="ghost bad" onclick="openReportModal(${user.id})">Report</button>`;

  return `
    <div class="cover"></div>
    <div class="prof">
      <div class="row">
        ${avatar(user, 'lg')}
        <div class="acts">${buttons}</div>
      </div>
      <h3>
        ${escapeHtml(user.name)}
        <span class="badge ${user.isPremium ? 'pm' : ''}">${badgeText}</span>
      </h3>
      <div class="mut">${metaLine(user)}</div>
      <div class="tags">${tags}</div>
    </div>`;
}

function renderHome() {
  const me = state.user;
  const topThree = state.matches ? state.matches.slice(0, BASIC_MATCH_LIMIT) : null;

  const matchRows = topThree
    ? topThree.map((match, index) => renderMatchRow(match, index, index + 1)).join('')
    : `<div class="empty"><div class="big">💘</div><p>Please generate matches first.</p></div>`;

  const upsell = me.isPremium ? '' : `
    <div class="card pr">
      <div>
        <b>Basic shows ${BASIC_MATCH_LIMIT} matches.</b>
        <div class="mut">Go Premium for unlimited matches.</div>
      </div>
      <button class="cta" onclick="goTo('premium')">Go Premium</button>
    </div>`;

  return `
    <div class="head"><h2>Your profile</h2></div>
    ${renderProfileCard(me, true)}
    <div class="head" style="position:static">
      <h2 style="font-size:17px">Top matches</h2>
      <button class="cta" onclick="generateMatches()">Generate matches</button>
    </div>
    ${matchRows}
    ${upsell}`;
}

// Scores every eligible user against the current user, best first
function generateMatches() {
  const years = [...new Set(
    users.map((u) => u.updatedDate?.slice(0, 4)).filter(Boolean)
  )].sort((a, b) => b - a);

  const yearOptions = years
    .map((year) => `<option value="${year}">${year}</option>`)
    .join('');

  openModal(`
    <h3>Generate User Compatibility Report</h3>
    <p class="mut">Select the reporting year based on the date their interests were last updated.</p>

    ${selectField('Reporting Year', 'matchUpdatedYear', years, state.matchUpdatedYear || years[0])}

    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="confirmGenerateMatches()">Generate Matches</button>
    </div>
  `);
}

function confirmGenerateMatches() {
  const selectedYear = valueOf('matchUpdatedYear');

  if (!selectedYear) {
    toast('Please select a reporting year');
    return;
  }

  state.matchUpdatedYear = selectedYear;
  state.matchYearFilter = '';

  const me = state.user;

  state.matches = users
    .filter((other) =>
      other.id !== me.id &&
      other.access === 'User' &&
      other.accountStatus === 'Active' &&
      other.updatedDate?.startsWith(selectedYear)
    )
    .map((other) => ({
      ...other,
      score: computeScore(me, other)
    }))
    .sort((a, b) => b.score - a.score);

  closeModal();
  toast('Matches ready');
  render();
}

function renderMatchRow(match, animationIndex, rank) {
  return `
    <div class="item" style="--i:${animationIndex}" onclick="openProfileModal(${match.id})">
      <div class="rk">${rank}</div>
      ${avatar(match)}
      <div class="grow">
        <b>${escapeHtml(match.name)}</b> <span class="mut">${metaLine(match)}</span>
        <div class="bar" style="--w:${match.score * 20}%"><i></i></div>
      </div>
      <b>${match.score}/5</b>
    </div>`;
}

function renderMatches() {
  const me = state.user;
  const header = `
    <div class="head">
      <h2>Matches</h2>
      <button class="cta" onclick="generateMatches()">Generate matches</button>
    </div>`;

  if (!state.matches) {
    return `
      ${header}<div class="empty"><div class="big">💘</div><p>Please generate matches first.</p></div>
          <div class="card" style="--i:1">
      <h3 style="margin:0 0 6px">How matching works</h3>
      <div class="mut">
        We compare profiles based on school preferences, sports, hobbies, family plans, and relationship goals, 
        assigning each a compatibility score out of 5. Key criteria, such as sexual orientation, preferred school, 
        and relationship goals, carry greater weight in the overall score.
      </div>
    </div>`;
  }

  // Year filter options come from the interests update dates
  const years = [...new Set(
    state.matches
      .map((m) => m.updatedDate?.slice(0, 4))
      .filter(Boolean)
  )].sort((a, b) => b - a);

  const yearOptions = years
    .map((y) => `<option ${String(y) === String(state.matchYearFilter) ? 'selected' : ''}>${y}</option>`)
    .join('');

  // Basic accounts only see the top few. Rank always uses the full list.
  const limit = me.isPremium ? state.matches.length : BASIC_MATCH_LIMIT;
  const visible = state.matches
    .filter((m) => !state.matchYearFilter || m.updatedDate?.startsWith(state.matchYearFilter))
    .slice(0, limit);

  const rows = visible.map((match, index) => {
    const rank = state.matches.findIndex((m) => m.id === match.id) + 1;
    return renderMatchRow(match, index, rank);
  }).join('');

  const upsell = me.isPremium ? '' : `
    <div class="card pr">
      <div>
        <b>Want more than ${BASIC_MATCH_LIMIT}?</b>
        <div class="mut">Premium unlocks every match.</div>
      </div>
      <button class="cta" onclick="goTo('premium')">Go Premium</button>
    </div>`;

  return `
    ${header}
    <div class="fil">
      <select onchange="state.matchYearFilter = this.value; render()">
        <option value="">Filter by last time updated</option>
        ${yearOptions}
      </select>
      <span class="mut" style="align-self:center"></span>
    </div>
    ${rows || '<div class="empty">No matches for this year.</div>'}
    ${upsell}`;
}

// View another user's profile (only reachable from the match list)
function openProfileModal(userId) {
  const user = users.find((u) => u.id === userId);
  openModal(`
    ${renderProfileCard(user, false)}
    <div class="acts" style="padding:0 18px 18px">
      <button class="ghost" onclick="closeModal()">Close</button>
    </div>`, 'wide');
}

function openReportModal(userId) {
  const user = users.find((u) => u.id === userId);
  openModal(`
    <h3>Report ${escapeHtml(user.name)}?</h3>
    ${selectField('Category', 'reportCategory', REPORT_CATEGORIES)}
    <label class="f">
      <span>Details</span>
      <textarea id="reportDetails" rows="4" placeholder="Tell us what happened"></textarea>
    </label>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="submitReport(${userId})">Report user</button>
    </div>`);
}

function submitReport(reportedId) {
  const reason = valueOf('reportDetails').trim();
  if (!reason) {
    toast('Add a few details first');
    return;
  }

  tickets.unshift({
    id: nextId(),
    reporterId: state.user.id,
    reportedId,
    category: valueOf('reportCategory'),
    reason,
    status: 'Open',
    action: 'Pending',
    date: TODAY,
    resolvedDate: null,
  });

  closeModal();
  toast('Report filed. Thank you');
  if (state.page === 'tickets') render();
}

function openPasswordModal() {
  openModal(`
    <h3>Change password</h3>
    ${textField('Current password', 'oldPassword', 'password')}
    ${textField('New password', 'newPassword', 'password')}
    ${textField('Confirm new password', 'confirmPassword', 'password')}
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="savePassword()">Change password</button>
    </div>`);
}

function savePassword() {
  if (!valueOf('oldPassword')) return toast('Enter your current password');
  if (valueOf('newPassword').length < 6) return toast('New password needs 6+ characters');
  if (valueOf('newPassword') !== valueOf('confirmPassword')) return toast('Passwords do not match');

  closeModal();
  toast('Password changed');
}

function openInterestsModal() {
  const me = state.user;
  if (state.user.access === 'Admin') return;
  openModal(`
    <h3>Update interests</h3>
    <div class="g2">
      ${selectField('Sexual orientation', 'orientation', ORIENTATIONS, me.orientation)}
      ${selectField('Preferred school', 'prefSchool', SCHOOLS, me.prefSchool)}
      ${selectField('Main sport', 'sport', SPORTS, me.sport)}
      ${selectField('Main hobby', 'hobby', HOBBIES, me.hobby)}
      ${selectField('Family preferences', 'family', FAMILY_PREFS, me.family)}
      ${selectField('Relationship goals', 'goal', GOALS, me.goal)}
    </div>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="saveInterests()">Apply changes</button>
    </div>`);
}

function saveInterests() {
  Object.assign(state.user, {
    orientation: valueOf('orientation'),
    prefSchool: valueOf('prefSchool'),
    sport: valueOf('sport'),
    hobby: valueOf('hobby'),
    family: valueOf('family'),
    goal: valueOf('goal'),
    updatedDate: new Date().toISOString().slice(0, 10),
  });
  if (state.user.access === 'Admin') return;

  state.matches = null; // old scores no longer apply
  closeModal();
  render();
  toast('Interests updated');
}


// ============================================================
// 7. TICKETS, FINANCES, PREMIUM
// ============================================================

function renderTickets() {
  const mine = tickets.filter((t) => t.reporterId === state.user.id);

  const cards = mine.map((t, index) => `
    <div class="card" style="--i:${index}">
      <div style="display:flex;justify-content:space-between;gap:8px">
        <b>Ticket #${t.id}</b>
        <span class="badge ${statusClass(t.status)}">${t.status}</span>
      </div>
      <div class="mut">${t.category} · against ${escapeHtml(nameOf(t.reportedId))} · ${t.date}</div>
      <p style="margin:8px 0">${escapeHtml(t.reason)}</p>
      <span class="badge ${statusClass(t.action)}">Action: ${t.action}</span>
    </div>`).join('');

  const emptyState = `
    <div class="empty">
      <div class="big">🎟️</div>
      <p>No tickets yet. Report a profile you are matched with from its page.</p>
    </div>`;

  return `
    <div class="head">
      <h2>Tickets</h2>
      <button class="cta" onclick="openFileTicketModal()">File ticket</button>
    </div>
    ${cards || emptyState}`;
}

function openFileTicketModal() {
  // Dropdown values look like "1003 · typeKita"; the id is read back with parseInt
  const others = users
    .filter((u) => u.id !== state.user.id && u.access === 'User')
    .map((u) => `${u.id} · ${u.name}`);

  openModal(`
    <h3>File ticket</h3>
    ${selectField('Profile', 'ticketTarget', others)}
    ${selectField('Category', 'reportCategory', REPORT_CATEGORIES)}
    <label class="f">
      <span>Details</span>
      <textarea id="reportDetails" rows="4" placeholder="Type details here"></textarea>
    </label>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="submitReport(parseInt(valueOf('ticketTarget')))">File ticket</button>
    </div>`);
}

function renderFinances() {
  const mine = payments.filter((p) => p.userId === state.user.id);

  const rows = mine.map((p, index) => `
    <div class="item" style="--i:${index};cursor:default">
      <div class="grow">
        <b>Payment #${p.id}</b>
        <div class="mut">${p.purpose} · ${p.method} · ${p.date}</div>
      </div>
      <b>₱${p.amount}</b>
      <span class="badge ${statusClass(p.status)}">${p.status}</span>
    </div>`).join('');

  const goPremium = state.user.isPremium ? '' : `<button class="cta" onclick="goTo('premium')">Go Premium</button>`;

  return `
    <div class="head"><h2>Finances</h2>${goPremium}</div>
    ${rows || '<div class="empty"><div class="big">👛</div><p>No payments yet.</p></div>'}`;
}

function renderPremium() {
  if (state.user.isPremium) {
    return `
      <div class="head"><h2>Premium</h2></div>
      <div class="empty">
        <div class="big">👑</div>
        <p><b>You are Premium for life.</b><br>Enjoy unlimited matches.</p>
      </div>`;
  }

  const methodButtons = PAYMENT_METHODS.map((method) => `
    <button class="${method === state.payMethod ? 'on' : ''}"
            onclick="state.payMethod = '${method}'; render()">${method}</button>`).join('');

  return `
    <div class="head"><h2>Purchase Premium</h2></div>
    <div class="card pr" style="flex-direction:column;align-items:flex-start">
      <span class="badge pm">Sulyap Premium</span>
      <div class="price">₱${PREMIUM_PRICE}</div>
      <div class="mut">One-time payment · lifetime account</div>
      <ul class="ft">
        <li>Unlimited matches, swipe and like as much as you want</li>
        <li>See who liked you</li>
        <li>Priority: get seen more</li>
      </ul>
      <b>Secured payment</b>
      <div class="pay">${methodButtons}</div>
      <button class="cta" onclick="buyPremium()">Pay ₱${PREMIUM_PRICE} with ${state.payMethod}</button>
    </div>`;
}

function buyPremium() {
  payments.unshift({
    id: nextId(),
    userId: state.user.id,
    amount: PREMIUM_PRICE,
    method: state.payMethod,
    status: 'Paid',
    purpose: 'Premium',
    date: TODAY,
  });
  state.user.isPremium = true;

  launchConfetti();
  toast('You are Premium now!');
  goTo('home');
}


// ============================================================
// 8. ADMIN DASHBOARD
// ============================================================

// Describes each admin table: which array it reads, which columns to show,
// which columns can be filtered, and which fields the "Update" form edits.
const ADMIN_TABLES = {
  profiles: {
    title: 'Profiles',
    data: users,
    columns: [
      { key: 'id', label: 'User ID' },
      { key: 'name', label: 'Username' },
      { key: 'email', label: 'Email' },
      { key: 'birthYear', label: 'Birthyear' },
      { key: 'gender', label: 'Gender' },
      { key: 'school', label: 'School' },
      { key: 'accountStatus', label: 'Account Status', badge: true },
      { key: 'isPremium', label: 'Premium Status', format: (r) => r.isPremium ? 'Lifetime' : 'Not subscribed' },
      { key: 'access', label: 'Access' },
    ],
    filters: ['accountStatus', 'isPremium', 'access'],
    editable: ['name', 'accountStatus', 'access', 'isPremium'],
  },

  interests: {
    title: 'Interests',
    data: users.filter((u) => u.access !== 'Admin'),
    columns: [
      { key: 'id', label: 'User ID' },
      { key: 'orientation', label: 'Sexual Orientation' },
      { key: 'prefSchool', label: 'Preferred School' },
      { key: 'sport', label: 'Main Sport' },
      { key: 'hobby', label: 'Main Hobby' },
      { key: 'family', label: 'Family Preferences' },
      { key: 'goal', label: 'Relationship Goals' },
      { key: 'updatedDate', label: 'Date Updated' },
    ],
    filters: ['prefSchool', 'orientation', 'goal'],
    editable: ['orientation', 'prefSchool', 'sport', 'hobby', 'family', 'goal'],
  },

  finances: {
    title: 'Finances',
    data: payments,
    columns: [
      { key: 'userId', label: 'User ID' },
      { key: 'id', label: 'Payment ID' },
      { key: 'amount', label: 'Transaction Amount', format: (r) => `₱${r.amount}` },
      { key: 'status', label: 'Payment Status', badge: true },
      { key: 'method', label: 'Payment Method' },
      { key: 'date', label: 'Date Paid' },
      { key: 'purpose', label: 'Purpose' },
    ],
    filters: ['status', 'method', 'purpose'],
    editable: ['status', 'method', 'amount'],
  },

  tickets: {
    title: 'Tickets',
    data: tickets,
    columns: [
      { key: 'reporterId', label: 'Reporter ID' },
      { key: 'reportedId', label: 'Reported ID' },
      { key: 'id', label: 'Ticket ID' },
      { key: 'category', label: 'Category' },
      { key: 'reason', label: 'Reason' },
      { key: 'status', label: 'Status', badge: true },
      { key: 'date', label: 'Date Issued' },
      { key: 'resolvedDate', label: 'Date Resolved', format: (r) => r.resolvedDate || '—' },
      { key: 'action', label: 'Action Taken', badge: true },
    ],
    filters: ['status', 'category', 'action'],
    editable: ['status', 'action', 'reason'],
  },
};

// Value shown in a table cell (uses the column's format function if it has one)
function cellValue(row, column) {
  return column.format ? column.format(row) : row[column.key];
}

function renderAdmin() {
  const tableTabs = Object.keys(ADMIN_TABLES).map((key) => [
    key,
    ADMIN_TABLES[key].title
  ]);

  const tabButtons = tableTabs.map(([key, title]) => `
    <button class="${state.adminTab === key ? 'on' : ''}"
            onclick="state.adminTab = '${key}'; render()">
      ${title}
    </button>
  `).join('');

  const content = renderAdminTable(state.adminTab);

  return `
    <div class="head">
      <h2>Dashboard</h2>
      <button class="ghost" onclick="openPasswordModal()">Change password</button>
    </div>

    <div class="tabs">${tabButtons}</div>
    ${content}
  `;
}

function renderAdminTable(tabName) {
  const table = ADMIN_TABLES[tabName];
  const activeFilters = state.adminFilters[tabName] || {};
  const columnFor = (key) => table.columns.find((c) => c.key === key);

  // Keep only rows that match every chosen filter
  const rows = table.data.filter((row) => {
    return table.filters.every((key) => {
      return !activeFilters[key] || cellValue(row, columnFor(key)) === activeFilters[key];
    });
  });

  // One dropdown per filterable column, built from the values that exist
  const filterDropdowns = table.filters.map((key) => {
    const column = columnFor(key);
    const values = [...new Set(table.data.map((row) => cellValue(row, column)))];
    const options = values
      .map((v) => `<option ${activeFilters[key] === v ? 'selected' : ''}>${escapeHtml(v)}</option>`)
      .join('');
    return `
      <select onchange="setAdminFilter('${tabName}', '${key}', this.value)">
        <option value="">${column.label}: all</option>
        ${options}
      </select>`;
  }).join('');

  const headerCells = table.columns.map((c) => `<th>${c.label}</th>`).join('');

  const bodyRows = rows.map((row, index) => {
    const cells = table.columns.map((column) => {
      const value = cellValue(row, column);
      return column.badge
        ? `<td><span class="badge ${statusClass(value)}">${escapeHtml(value)}</span></td>`
        : `<td>${escapeHtml(value)}</td>`;
    }).join('');

    return `
      <tr style="--i:${index}">
        ${cells}
        <td>
          <button class="ghost sm" onclick="viewRecord('${tabName}', ${row.id})">View</button>
          <button class="ghost sm" onclick="openEditModal('${tabName}', ${row.id})">Edit</button>
          <button class="ghost sm bad" onclick="confirmDelete('${tabName}', ${row.id})">Delete</button>
        </td>
      </tr>`;
  }).join('');

  return `
    <div class="fil">${filterDropdowns}</div>
    <div class="tw">
      <table>
        <thead><tr>${headerCells}<th></th></tr></thead>
        <tbody>${bodyRows || '<tr><td colspan="9" class="mut">No records match.</td></tr>'}</tbody>
      </table>
    </div>`;
}

function setAdminFilter(tabName, key, value) {
  state.adminFilters[tabName] = { ...(state.adminFilters[tabName] || {}), [key]: value };
  render();
}

// View: show every field of one record
function viewRecord(tabName, id) {
  const record = ADMIN_TABLES[tabName].data.find((r) => r.id === id);
  const lines = Object.keys(record)
    .map((key) => `<b>${key}</b><span>${escapeHtml(record[key])}</span>`)
    .join('');

  openModal(`
    <h3>Record #${id}</h3>
    <div class="kv">${lines}</div>
    <div class="acts"><button class="ghost" onclick="closeModal()">Close</button></div>`);
}

// Dropdown choices for a field in the Update form (null = plain text box)
function editOptionsFor(tabName, key) {
  if (key === 'action') return null;
  if (key === 'status' && tabName === 'finances') return ['Paid', 'Pending', 'Failed', 'Refunded'];
  if (key === 'status' && tabName === 'tickets') return ['Open', 'Pending', 'Resolved'];
  if (key === 'isPremium') return ['Premium', 'Basic'];
  return FIELD_OPTIONS[key] || null;
}

// Update: form built from the table's `editable` list
function openEditModal(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table.data.find((r) => r.id === id);

  const fields = table.editable.map((key) => {
    const options = editOptionsFor(tabName, key);
    if (key === 'isPremium') {
      return selectField('Premium', `edit_${key}`, options, record.isPremium ? 'Premium' : 'Basic');
    }
    if (options) return selectField(key, `edit_${key}`, options, record[key]);
    return textField(key, `edit_${key}`, 'text', record[key]);
  }).join('');

  openModal(`
    <h3>Update #${id}</h3>
    ${fields}
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="saveEdit('${tabName}', ${id})">Save changes</button>
    </div>`);
}

function saveEdit(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table.data.find((r) => r.id === id);
  const previousStatus = record.status;

  table.editable.forEach((key) => {
    const value = valueOf(`edit_${key}`);
    if (key === 'isPremium') record[key] = value === 'Premium';
    else if (key === 'amount') record[key] = Number(value);
    else record[key] = value;
  });

  if (tabName === 'interests') {
    record.updatedDate = new Date().toISOString().slice(0, 10);
  }

  if (tabName === 'tickets') {
    if (record.status === 'Resolved' && previousStatus !== 'Resolved') {
      record.resolvedDate = TODAY;
    } else if (record.status !== 'Resolved') {
      record.resolvedDate = null;
    }
  }

  closeModal();
  render();
  toast('Saved');
}

// Delete: asks first, then removes the record from its array
function confirmDelete(tabName, id) {
  openModal(`
    <h3>Delete record #${id}?</h3>
    <p class="mut">This cannot be undone.</p>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="deleteRecord('${tabName}', ${id})">Delete</button>
    </div>`);
}

function deleteRecord(tabName, id) {
  const data = ADMIN_TABLES[tabName].data;
  data.splice(data.findIndex((r) => r.id === id), 1);

  closeModal();
  render();
  toast('Deleted');
}

// ============================================================
// REPORTS
// ============================================================

function renderReports() {
  const reportTabs = [
    ['monthly', 'Monthly Premium Subscriptions'],
    ['incidents', 'Profile Incidents'],
  ];

  const tabButtons = reportTabs.map(([key, title]) => `
    <button class="${state.reportTab === key ? 'on' : ''}"
            onclick="state.reportTab = '${key}'; render()">
      ${title}
    </button>
  `).join('');

  const hasGenerated = state.reportGenerated[state.reportTab];

  const content = hasGenerated
    ? (state.reportTab === 'monthly'
        ? renderMonthlyReport()
        : renderIncidentsReport())
    : `
      <div class="empty">
        <div class="big">📊</div>
        <p>Click Generate Report to view ${state.reportTab === 'monthly' ? 'monthly premium' : 'incident'} records.</p>
      </div>
    `;

  return `
    <div class="head">
      <h2>Reports</h2>
      <button class="cta" onclick="generateReport()">Generate Report</button>
    </div>

    <div class="tabs">${tabButtons}</div>
    ${content}
  `;
}

function generateReport() {
  if (state.reportTab === 'monthly') {
    openModal(`
      <h3>Generate Monthly Premium Report</h3>
      <p class="mut">Select the month and year based on the payment date.</p>
      <label class="f">
        <span>Reporting Month</span>
        <input type="month" id="selectedReportMonth" value="${state.reportMonth}">
      </label>
      <div class="acts">
        <button class="ghost" onclick="closeModal()">Cancel</button>
        <button class="cta" onclick="confirmGenerateReport()">Apply Filters</button>
      </div>
    `);
  } else {
    const userIds = [...new Set(tickets.map((t) => t.reportedId))].sort((a, b) => a - b);

    openModal(`
      <h3>Generate Profile Incident Report</h3>
      <p class="mut">Select the reported user and reporting period based on the ticket resolution date.</p>

      <label class="f">
        <span>Reported ID</span>
        <select id="selectedUserId">
          <option value="">Select User ID</option>
          ${userIds.map((id) => `<option value="${id}" ${String(state.incidentFilter.userId) === String(id) ? 'selected' : ''}>${id}</option>`).join('')}
        </select>
      </label>

      <div class="g2">
        ${selectField('Year', 'selectedYear', ['All', 2025, 2026], state.incidentFilter.year || 'All')}
        ${selectField('Month', 'selectedMonth', ['All', ...Array.from({length: 12}, (_, i) => i + 1)], state.incidentFilter.month || 'All')}
        ${selectField('Day', 'selectedDay', ['All', ...Array.from({length: 31}, (_, i) => i + 1)], state.incidentFilter.day || 'All')}
      </div>

      <div class="acts">
        <button class="ghost" onclick="closeModal()">Cancel</button>
        <button class="cta" onclick="confirmGenerateReport()">Apply Filters</button>
      </div>
    `);
  }
}

function confirmGenerateReport() {
  if (state.reportTab === 'monthly') {
    const month = valueOf('selectedReportMonth');

    if (!month) {
      toast('Please select a reporting month');
      return;
    }

    state.reportMonth = month;
  } else {
    const userId = valueOf('selectedUserId');

    if (!userId) {
      toast('Please select a user ID');
      return;
    }

    state.incidentFilter = {
      userId,
      year: valueOf('selectedYear') === 'All' ? '' : valueOf('selectedYear'),
      month: valueOf('selectedMonth') === 'All' ? '' : valueOf('selectedMonth'),
      day: valueOf('selectedDay') === 'All' ? '' : valueOf('selectedDay')
    };
  }

  state.reportGenerated[state.reportTab] = true;

  closeModal();
  render();
}

// REPORT: paid premium subscriptions for a chosen month
function renderMonthlyReport() {
  const paid = payments.filter((p) => {
    return p.purpose === 'Premium' && p.status === 'Paid' && p.date.startsWith(state.reportMonth);
  });
  const total = paid.reduce((sum, p) => sum + p.amount, 0);

  const rows = paid.map((p, index) => `
    <tr style="--i:${index}">
      <td>${p.userId}</td>
      <td>${p.id}</td>
      <td>₱${p.amount}</td>
      <td>${p.method}</td>
    </tr>`).join('');

  return `
    <div class="fil">
      <input type="month" value="${state.reportMonth}" onchange="state.reportMonth = this.value; render()">
      <span class="mut" style="align-self:center">Paid premium subscriptions</span>
    </div>
    <div class="tw">
      <table>
        <thead><tr><th>User ID</th><th>Payment ID</th><th>Amount</th><th>Method</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" class="mut">No subscriptions this month.</td></tr>'}</tbody>
      </table>
    </div>
    <div class="card"><b>Total: ₱${total}</b></div>`;
}

// REPORT: ticket incidents, ordered by category, filtered by day/month/year
function renderIncidentsReport() {
  const filter = state.incidentFilter;

  const matching = tickets
    .filter((t) => {
      if (t.status !== 'Resolved' || !t.resolvedDate || String(t.reportedId) !== String(filter.userId)) return false;

      const [year, month, day] = t.resolvedDate.split('-');

      return (!filter.year || year === String(filter.year))
          && (!filter.month || month === String(filter.month).padStart(2, '0'))
          && (!filter.day || day === String(filter.day).padStart(2, '0'));
    })
    .sort((a, b) => a.category.localeCompare(b.category) || a.id - b.id);

  const rows = matching.map((t, index) => `
    <tr style="--i:${index}">
      <td>${t.id}</td>
      <td>${escapeHtml(t.category)}</td>
      <td>${t.reportedId}</td>
      <td style="white-space:normal;min-width:200px">${escapeHtml(t.reason)}</td>
      <td><span class="badge ${statusClass(t.action)}">${escapeHtml(t.action)}</span></td>
      <td>${t.resolvedDate}</td>
    </tr>`).join('');

  return `
    <div class="tw">
      <table>
        <thead>
          <tr><th>Ticket ID</th><th>Category</th><th>Reported ID</th><th>Reason</th><th>Action Taken</th><th>Date Resolved</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="6" class="mut">No resolved incidents found for this user and reporting period.</td></tr>'}</tbody>
      </table>
    </div>`;
}


// ============================================================
// START
// ============================================================
loadSavedTheme();
render();

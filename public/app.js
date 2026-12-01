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
const TODAY = (() => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
})();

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
};

// will hold records from backend
let users = [];
let payments = [];
let tickets = [];
let ticketsAgainst = [];
let interests = [];
let availableMatches = [];
let allAvailableMatches = [];

const API_URL = '/api';

async function apiRequest(endpoint, method = 'GET', data = null) {
  const options = {
    method,
    credentials: 'include',
    headers: {
      Accept: 'application/json'
    }
  };

  if (data !== null) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(data);
  }

  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, options);
  } catch (error) {
    throw new Error('Cannot connect to the server. Check that your backend is running.');
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || `Request failed (${response.status}).`);
  }

  return result;
}

// for password visibility icons
const eyeIcon = `
  <svg viewBox="0 0 24 24" width="20" height="20"
       fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
`;

const eyeOffIcon = `
  <svg viewBox="0 0 24 24" width="20" height="20"
       fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 3l18 18"/>
    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/>
    <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.5 15.5 0 0 1-4 4.8"/>
    <path d="M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.5 0 2.8-.4 4-1"/>
  </svg>
`;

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
  adminSearch: {},         // { tabName: 'search text' }
  adminPage: {},           // { tabName: 1 }
  matchReport: { userId: '', year: '', month: '', matches: [] },
  adminSort: {},        // { tabName: { key, dir } }
  adminSelected: {},    // { tabName: [ids] }
  matchFilters: { school: '', goal: '', minAge: '', maxAge: '' },
  ticketTab: 'filed',      // filed | against
};

const ADMIN_PAGE_SIZE = 10;

function replaceArray(target, records) {
  target.splice(0, target.length, ...records);
}

function normalizePayment(payment) {
  const validStatuses = ['Paid', 'Pending', 'Failed', 'Refunded'];

  const status = validStatuses.includes(payment.status)
    ? payment.status
    : payment.status === true || payment.status === 1 ||
      payment.status === '1'
      ? 'Paid'
      : 'Pending';

  const premium =
    payment.purpose === true ||
    payment.purpose === 1 ||
    payment.purpose === '1' ||
    payment.purpose === 'Premium';

  return {
    ...payment,
    amount: Number(payment.amount) || 0,
    status,
    purpose: premium ? 'Premium' : 'Other'
  };
}

async function loadFinances() {
  if (!state.user || state.user.access === 'Admin') return;

  try {
    const result = await apiRequest('/finances');
    replaceArray(
      payments,
      (result.finances || []).map(normalizePayment)
    );

    if (state.page === 'finances') render();
  } catch (error) {
    console.error('Failed to load finances:', error);
    toast(error.message || 'Unable to load payment records.');
  }
}

async function loadAdminData() {
  try {
    if (state.user?.access !== 'Admin') {
      throw new Error('Unauthorized access');
    }

    const [
      profileResult,
      interestResult,
      paymentResult,
      ticketResult
    ] = await Promise.all([
      apiRequest('/admin/profiles'),
      apiRequest('/admin/interests'),
      apiRequest('/admin/finances'),
      apiRequest('/admin/tickets')
    ]);

    replaceArray(users, profileResult.profiles || []);
    replaceArray(interests, interestResult.interests || []);
    replaceArray(payments,(paymentResult.finances || []).map(normalizePayment));
    replaceArray(tickets, ticketResult.tickets || []);

    render();

  } catch (error) {
    console.error('Admin data loading failed:', error);
    toast(error.message || 'Unable to load admin records.');
  }
}


// ============================================================
// 3. SMALL HELPERS
// ============================================================

const $ = (selector) => document.querySelector(selector);
const valueOf = (id) => document.getElementById(id).value;
const nameOf = (userId) => {
  const user =
    users.find((u) => Number(u.id) === Number(userId)) ||
    availableMatches.find((u) => Number(u.id) === Number(userId));

  return user?.name || 'deleted user';
};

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
  if (type === 'password') {
    return `
      <label class="f">
        <span>${label}</span>
        <div class="password-wrapper">
          <input
            id="${id}"
            type="password"
            value="${escapeHtml(value)}"
            autocomplete="current-password"
          >
          <button
            type="button"
            class="password-toggle"
            onclick="togglePasswordVisibility('${id}', this)"
            aria-label="Show password"
            title="Show password"
          >
            ${eyeOffIcon}
          </button>
        </div>
      </label>`;
  }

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
  const id = Number(user?.id) || 0;
  const name = String(user?.name || 'U');
  const hue = (id * 47) % 360;

  return `
    <div class="av ${sizeClass}"
         style="background:linear-gradient(135deg,hsl(${hue} 90% 62%),var(--pk))">
      ${escapeHtml(name[0].toUpperCase())}
    </div>`;
}

// "F · 2007 · DLSU"
function metaLine(user) {
  return [
    user.gender || 'Not specified',
    user.birthYear ?? '—',
    user.school || 'Not specified'
  ].join(' · ');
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

function togglePasswordVisibility(inputId, button) {
  const input = document.getElementById(inputId);

  if (!input) return;

  const showPassword = input.type === 'password';

  input.type = showPassword ? 'text' : 'password';

  button.innerHTML = showPassword ? eyeIcon : eyeOffIcon;
  button.setAttribute(
    'aria-label',
    showPassword ? 'Hide password' : 'Show password'
  );
  button.setAttribute(
    'title',
    showPassword ? 'Hide password' : 'Show password'
  );

  button.classList.toggle('visible', showPassword);
}

function passesPremiumFilters(match) {
  const f = state.matchFilters;
  const age = Number(TODAY.slice(0, 4)) - Number(match.birthYear); // from birth year only

  return (!f.school || match.school === f.school)
    && (!f.goal || match.goal === f.goal)
    && (!f.minAge || age >= Number(f.minAge))
    && (!f.maxAge || age <= Number(f.maxAge));
}

function setMatchFilter(key, value) {
  state.matchFilters[key] = value;
  render();
}

function clearMatchFilters() {
  state.matchFilters = { school: '', goal: '', minAge: '', maxAge: '' };
  render();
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
    document.title = 'Sulyap';
    renderAuth();
    return;
  }

  const me = state.user;
  const isAdmin = me.access === 'Admin';
  const pageTitles = {
    home: 'Profile', matches: 'Matches', tickets: 'Tickets', finances: 'Finances',
    premium: 'Premium', notifications: 'Alerts', admin: 'Dashboard', reports: 'Reports'
  };
  document.title = `${pageTitles[state.page] || 'Home'} · Sulyap`;

  // Admins see Profile, Dashboard, and Reports.
  // Regular users never see admin pages.
  const navItems = NAV_ITEMS.filter((item) => {
    return isAdmin
      ? ['admin', 'reports'].includes(item.page)
      : !['admin', 'reports'].includes(item.page);
  });

  const navButtons = navItems.map((item) => `
    <button class="nav ${state.page === item.page ? 'on' : ''} ${item.page === 'finances' ? 'nav-finances' : ''}" onclick="goTo('${item.page}')">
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
  if (me.access === 'Admin') return '';

  const mine = payments.filter((p) => Number(p.userId) === Number(me.id));
  const paidTotal = mine
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const finances = `
    <div class="card fin-card ${state.page === 'finances' ? 'active' : ''}" style="--i:0">
      <h3 style="margin:0 0 6px">Finances</h3>
      <div class="mut">${mine.length} payment${mine.length === 1 ? '' : 's'} · ₱${paidTotal.toLocaleString('en-PH')} paid</div>
      <button class="ghost" style="margin-top:12px" onclick="goTo('finances')">View</button>
    </div>`;

  const upsell = !me.isPremium ? `
    <div class="card" style="--i:1">
      <h3 style="margin:0 0 6px">Go Premium</h3>
      <div class="mut">Unlimited matches, see who liked you and get seen first.</div>
      <div class="price" style="font-size:30px">₱${PREMIUM_PRICE}</div>
      <button class="cta" onclick="goTo('premium')">Upgrade for life</button>
    </div>` : '';

  return `${finances}${upsell}`;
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

async function logOut() {
  try {
    await apiRequest('/logout', 'POST');
  } catch (error) {
    console.error('Logout failed:', error);
  }

  closeModal();

  state.user = null;
  state.matches = null;
  state.signupDraft = {};
  state.authMode = 'login';
  state.page = 'home';

  replaceArray(users, []);
  replaceArray(interests, []);
  replaceArray(payments, []);
  replaceArray(tickets, []);
  replaceArray(availableMatches, []);
  replaceArray(allAvailableMatches, []);
  replaceArray(ticketsAgainst, []);
  state.ticketTab = 'filed';
  state.matchFilters = { school: '', goal: '', minAge: '', maxAge: '' };
  state.adminSelected = {};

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
      <p class="mut">No account? <button class="lnk" onclick="setAuthMode('signup1')">Create a new account</button></p>`;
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

async function handleLogin() {
  const email = valueOf('email').trim().toLowerCase();
  const password = valueOf('password');

  if (!email || !password) {
    toast('Enter your email and password');
    return;
  }

  try {
    const result = await apiRequest('/login', 'POST', {
      email,
      password
    });

    state.user = result.user;
    await loadInterests();

    if (state.user.access !== 'Admin') {
      await Promise.all([
        loadMatches(),
        loadTickets(),
        loadFinances()
      ]);
    }

    state.matches = null;

    if (state.user.access === 'Admin') {
      state.page = 'admin';
      await loadAdminData();
    } else {
      state.page = 'home';
      render();
    }

  } catch (error) {
    toast(error.message || 'Invalid email or password');
  }
}

function handleSignupStep1() {
  const email = valueOf('email').trim().toLowerCase();
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z]{2,})+$/;
  const name = valueOf('displayName').trim();
  const password = valueOf('password');
  const birthYear = Number(valueOf('birthYear'));

  if (
    !emailRegex.test(email.trim()) ||
    password.length < 8 ||
    !name.trim()
  ) {
    toast('Enter a valid email, an 8+ character password and a name.');
    return;
  }

  if (!birthYear || birthYear < 1900 || birthYear > new Date().getFullYear()) {
    toast('Enter a valid birth year');
    return;
  }

  const currentYear = new Date().getFullYear();

  if (birthYear > currentYear - 18) {
    toast('Sulyap is only available to users aged 18 and above.');
    return;
  }

  state.signupDraft = {
    email,
    password,
    name,
    birthYear,
    gender: valueOf('gender'),
    school: valueOf('school')
  };

  setAuthMode('signup2');
}

async function handleSignupDone() {
  const d = state.signupDraft;

  const interestsData = {
    orientation: valueOf('orientation'),
    prefSchool: valueOf('prefSchool'),
    sport: valueOf('sport'),
    hobby: valueOf('hobby'),
    family: valueOf('family'),
    goal: valueOf('goal')
  };

  try {
    const result = await apiRequest('/signup', 'POST', {
      ...d,
      interests: interestsData
    });

    const loginResult = await apiRequest('/login', 'POST', {
      email: d.email,
      password: d.password
    });

    state.user = loginResult.user;
    await loadInterests();
    await Promise.all([
      loadMatches(),
      loadTickets(),
      loadFinances()
    ]);
    state.matches = null;
    state.page = 'home';
    state.signupDraft = {};

    render();
    toast('Welcome to Sulyap');

  } catch (error) {
    toast(error.message || 'Unable to create account');
  }
}

// ============================================================
// 6. PROFILE AND MATCHES
// ============================================================

// Profile header card. `isOwn` decides which buttons show.
function renderProfileCard(user, isOwn, matchedFields = []) {
  const tags = [
    { field: 'sport', value: user.sport },
    { field: 'hobby', value: user.hobby },
    { field: 'family_preferences', value: user.family },
    { field: 'relationship_goals', value: user.goal },
    { field: 'preferred_school', value: user.prefSchool ? `${user.prefSchool} preferred` : null },
    { field: 'sexual_orientation', value: user.orientation }
  ]
    .filter((tag) => tag.value)
    .map((tag) => {
      const highlighted = isMatchingField(tag.field, { matched_fields: matchedFields });

      return `
        <span class="tag ${highlighted ? 'matching-characteristic' : ''}">
          ${escapeHtml(tag.value)}
        </span>
      `;
    })
    .join('');

  const badgeText = user.access === 'Admin'
    ? 'Admin'
    : (user.isPremium ? 'Premium' : 'Basic');

  const buttons = isOwn
    ? `
      <button class="ghost" onclick="openEditProfileModal()">Edit profile</button>
      ${state.user.access !== 'Admin'
        ? `<button class="ghost" onclick="openInterestsModal()">Update interests</button>`
        : ''}
      <button class="ghost" onclick="openPasswordModal()">Change password</button>
    `
    : `<button class="ghost bad" onclick="openReportModal(${user.id})">Report</button>`;

  return `
    <div class="cover ${user.isPremium ? 'gold' : ''}"></div>
    <div class="prof">
      <div class="row">
        ${avatar(user, 'lg')}
        <div class="acts">${buttons}</div>
      </div>
      <h3>
        ${escapeHtml(user.name)}
        <span class="badge ${user.isPremium ? 'pm' : ''}">${badgeText}</span>
      </h3>
      <div class="mut">ID #${escapeHtml(user.id)} · ${metaLine(user)}</div>
      <div class="tags">${tags}</div>
    </div>`;
}

function isMatchingField(field, match) {
  const matchedFields = match?.matched_fields || [];
  return matchedFields.includes(field);
}

const MATCH_CRITERIA = [
  { field: 'preferred_school',   label: 'Preferred schools',  points: 3 },
  { field: 'relationship_goals', label: 'Relationship goal',  points: 3 },
  { field: 'sport',              label: 'Main sport',         points: 1 },
  { field: 'hobby',              label: 'Main hobby',         points: 1 },
  { field: 'family_preferences', label: 'Family preferences', points: 1 },
];

function renderMatchExplanation(match) {
  if (match.compatibilityPoints === undefined) return '';

  const me = state.user;
  const matched = match.matched_fields || [];

  const values = {
    relationship_goals: [me.goal, match.goal],
    sport: [me.sport, match.sport],
    hobby: [me.hobby, match.hobby],
    family_preferences: [me.family, match.family],
  };

  const describe = (field, hit) => {
    if (field === 'preferred_school') {
      return hit ? `${me.school} ↔ ${match.school}` : 'Not a mutual preference';
    }
    const [mine, theirs] = values[field];
    if (!hit) return `You: ${mine} · Them: ${theirs}`;
    return mine === theirs ? `Both: ${mine}` : `You: ${mine} · Them: ${theirs}`;
  };

  const rows = MATCH_CRITERIA.map((c) => {
    const hit = matched.includes(c.field);

    return `
      <li class="why ${hit ? 'hit' : ''}">
        <span class="why-icon">${hit ? '✓' : '–'}</span>
        <div class="grow">
          <b>${c.label}</b>
          <div class="mut">${escapeHtml(describe(c.field, hit))}</div>
        </div>
        <b>${hit ? c.points : 0}/${c.points}</b>
      </li>`;
  }).join('');

  return `
    <div class="card">
      <h3 style="margin:0 0 4px">Why you matched</h3>
      <div class="mut">${match.compatibilityPoints}/9 points · ${Number(match.compatibilityScore).toFixed(2)}% compatible</div>
      <ul class="why-list">${rows}</ul>
      <div class="mut" style="font-size:12px">Sexual orientation only decides who is eligible, so it adds no points.</div>
    </div>`;
}

function openProfileModal(userId) {
  const user =
    availableMatches.find((u) => Number(u.id) === Number(userId)) ||
    users.find((u) => Number(u.id) === Number(userId));

  if (!user) {
    toast('Unable to find this profile.');
    return;
  }

  openModal(`
    ${renderProfileCard(user, false, user.matched_fields || [])}
    ${renderMatchExplanation(user)}
    <div class="acts" style="padding:0 18px 18px">
      <button class="ghost" onclick="closeModal()">Close</button>
    </div>
  `, 'wide');
}

async function loadProfile() {
  try {
    const result = await apiRequest('/profile');

    state.user = {
      ...state.user,
      ...result.profile
    };

    render();

  } catch (error) {
    toast(error.message || 'Unable to load profile.');
  }
}

function openEditProfileModal() {
  if (!state.user) {
    toast('Please log in first.');
    return;
  }

  const me = state.user;

  const genderOptions = [
    ...new Set(['Male', 'Female', 'Non-binary', me.gender].filter(Boolean))
  ];

  const schoolOptions = [
    ...new Set([...SCHOOLS, me.school].filter(Boolean))
  ];

  openModal(`
    <h3>Edit profile</h3>

    ${textField('Display name', 'editName', 'text', me.name)}

    ${selectField(
      'Gender',
      'editGender',
      genderOptions,
      me.gender
    )}

    ${selectField(
      'School',
      'editSchool',
      schoolOptions,
      me.school
    )}

    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="saveProfileChanges()">
        Save changes
      </button>
    </div>
  `);
}

async function saveProfileChanges() {
  const name = valueOf('editName').trim();
  const gender = valueOf('editGender');
  const school = valueOf('editSchool');

  if (!name) {
    toast('Display name cannot be empty.');
    return;
  }

  try {
    const result = await apiRequest('/profile', 'PUT', {
      name,
      gender,
      school
    });

    state.user.name = name;
    state.user.gender = gender;
    state.user.school = school;

    closeModal();
    render();

    toast(result.message || 'Profile updated successfully.');

  } catch (error) {
    toast(error.message || 'Unable to update profile.');
  }
}

async function loadInterests() {
  if (!state.user || state.user.access === 'Admin') return;

  try {
    const result = await apiRequest('/interests');

    if (result.interests) {
      Object.assign(state.user, result.interests);
    }
  } catch (error) {
    console.error('Failed to load interests:', error);
  }
}

async function loadMatches(year = null) {
  if (!state.user || state.user.access === 'Admin') return;

  try {
    const endpoint = year
      ? `/matches?year=${encodeURIComponent(year)}`
      : '/matches';

    const result = await apiRequest(endpoint);
    const matches = result.matches || [];

    replaceArray(availableMatches, matches);

    if (!year) {
      replaceArray(allAvailableMatches, matches);
    }

    console.log('Loaded matches:', matches);
    console.log('All available matches:', allAvailableMatches);

  } catch (error) {
    console.error('Failed to load matches:', error);
    toast(error.message || 'Unable to load matches.');
  }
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
        <div class="mut">Premium unlocks every match, plus filters by school, goal and age range.</div>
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
    ${topThree ? `
      <div class="hint">
        <span class="hint-text"><b>Tip:</b> Click a profile to view their profile card and see your matching analysis.</span>
      </div>` : ''}
    ${matchRows}
    ${upsell}`;
}

// Scores every eligible user against the current user, best first
function generateMatches() {
  if (!allAvailableMatches.length) {
    toast('No eligible profiles are available yet.');
    return;
  }

  const years = [
    ...new Set(
      allAvailableMatches
        .map((user) => user.updatedDate?.slice(0, 4))
        .filter(Boolean)
    )
  ].sort((a, b) => Number(b) - Number(a));

  if (!years.length) {
    toast('No interest records are available for reporting.');
    return;
  }

  openModal(`
    <h3>Generate compatibility report</h3>
    ${selectField('Reporting year', 'matchUpdatedYear', years)}
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="confirmGenerateMatches()">
        Generate report
      </button>
    </div>
  `);
}

async function confirmGenerateMatches() {
  const selectedYear = valueOf('matchUpdatedYear');

  if (!selectedYear) {
    toast('Please select a reporting year.');
    return;
  }

  try {
    const result = await apiRequest(
      `/matches?year=${encodeURIComponent(selectedYear)}`
    );

    replaceArray(availableMatches, result.matches || []);

    state.matchUpdatedYear = selectedYear;
    state.matchYearFilter = '';

    state.matches = availableMatches.map((other) => ({
      ...other,
      score: other.compatibilityScore
    }));

    closeModal();

    toast('Compatibility report generated.');
    render();

  } catch (error) {
    console.error('Failed to generate compatibility report:', error);
    toast(error.message || 'Unable to generate compatibility report.');
  }
}

function renderMatchRow(match, animationIndex, rank) {
  const score = Number(match.compatibilityScore ?? match.score ?? 0);

  return `
    <div class="item" style="--i:${animationIndex}" onclick="openProfileModal(${match.id})">
      <div class="rk">${rank}</div>
      ${avatar(match)}
      <div class="grow">
        <b>${escapeHtml(match.name)}</b>
        <span class="badge">ID #${escapeHtml(match.id)}</span>
        <div class="mut">${metaLine(match)}</div>
        <div class="bar" style="--w:${score}%"><i></i></div>
      </div>
      <b>${score.toFixed(2)}%</b>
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
        Compatibility is calculated by comparing users' interests, with a user's preferred school and relationship goals weighted more heavily than 
        sports, hobbies, and family preferences. 
        <br><br>
        Sexual orientation is used as an eligibility criterion to filter out incompatible matches 
        rather than contribute to the score. 
        <br><br>
        Results are ranked by their weighted compatibility percentage, from highest to lowest.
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

  // Premium-only filters
  const f = state.matchFilters;
  const schoolOptions = [...new Set(state.matches.map((m) => m.school).filter(Boolean))].sort()
    .map((s) => `<option ${f.school === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('');
  const goalOptions = GOALS
    .map((g) => `<option ${f.goal === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('');

  const premiumFilters = me.isPremium ? `
    <div class="fil" style="padding-top:0">
      <select onchange="setMatchFilter('school', this.value)">
        <option value="">School: all</option>${schoolOptions}
      </select>
      <select onchange="setMatchFilter('goal', this.value)">
        <option value="">Goal: all</option>${goalOptions}
      </select>
      <input type="number" min="18" max="99" placeholder="Min age" style="width:110px"
            value="${escapeHtml(f.minAge)}" onchange="setMatchFilter('minAge', this.value)">
      <input type="number" min="18" max="99" placeholder="Max age" style="width:110px"
            value="${escapeHtml(f.maxAge)}" onchange="setMatchFilter('maxAge', this.value)">
      <button class="ghost sm" onclick="clearMatchFilters()">Clear</button>
     </div>` : '';

  // Basic accounts only see the top few. Rank always uses the full list.
  const filteredMatches = state.matches.filter((m) =>
    (!state.matchYearFilter || m.updatedDate?.startsWith(state.matchYearFilter)) &&
    (!me.isPremium || passesPremiumFilters(m))
  );

  const limit = me.isPremium
    ? filteredMatches.length
    : BASIC_MATCH_LIMIT;

  const visible = filteredMatches.slice(0, limit);

  const rows = visible.map((match, index) => {
    const rank = state.matches.findIndex((m) => m.id === match.id) + 1;
    return renderMatchRow(match, index, rank);
  }).join('');

  const upsell = me.isPremium ? '' : `
    <div class="card pr">
      <div>
        <b>Want more than ${BASIC_MATCH_LIMIT}?</b>
        <div class="mut">Premium unlocks every match, plus filters by school, goal and age range.</div>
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
    </div>
    ${premiumFilters}
    ${rows ? `
      <div class="hint">
        <span class="hint-text"><b>Tip:</b> Click a profile to view their profile card and see your matching analysis.</span>
      </div>` : ''}
    ${rows || '<div class="empty">No matches for these filters.</div>'}
    ${upsell}`;
}

function openReportModal(userId) {
  const user =
    availableMatches.find((u) => Number(u.id) === Number(userId)) ||
    users.find((u) => Number(u.id) === Number(userId));

  if (!user) {
    toast('Unable to find this profile.');
    return;
  }

  openModal(`
    <h3>Report ${escapeHtml(user.name)}?</h3>
    ${selectField('Category', 'reportCategory', REPORT_CATEGORIES)}
    <label class="f">
      <span>Details</span>
      <textarea id="reportDetails" rows="4" placeholder="Tell us what happened"></textarea>
    </label>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="submitReport(${Number(userId)})">
        Report user
      </button>
    </div>
  `);
}

async function submitReport(reportedId) {
  const reason = valueOf('reportDetails').trim();
  const category = valueOf('reportCategory');

  if (!state.user) {
    toast('Please log in first.');
    return;
  }

  if (
    !Number.isInteger(Number(reportedId)) ||
    Number(reportedId) === Number(state.user.id) ||
    !reason ||
    !REPORT_CATEGORIES.includes(category)
  ) {
    toast('Select another profile, a valid category, and provide details.');
    return;
  }

  try {
    const result = await apiRequest('/tickets', 'POST', {
      reportedId: Number(reportedId),
      category,
      reason
    });

    closeModal();

    await loadTickets();

    toast(result.message || 'Ticket filed successfully.');
  } catch (error) {
    console.error('Failed to file ticket:', error);
    toast(error.message || 'Unable to file ticket.');
  }
}

async function loadTickets() {
  if (!state.user || state.user.access === 'Admin') {
    return;
  }

  try {
    const result = await apiRequest('/tickets');
    loadTicketsAgainst();

    replaceArray(tickets, result.tickets || []);

    if (state.page === 'tickets') {
      render();
    }

  } catch (error) {
    console.error('Failed to load tickets:', error);
    toast(error.message || 'Unable to load tickets.');
  }
}

async function loadTicketsAgainst() {
  if (!state.user || state.user.access === 'Admin') return;

  try {
    const result = await apiRequest('/tickets/against-me');
    replaceArray(ticketsAgainst, result.tickets || []);

    if (state.page === 'tickets') render();
  } catch (error) {
    console.error('Failed to load tickets against user:', error);
  }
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

async function savePassword() {
  const currentPassword = valueOf('oldPassword');
  const newPassword = valueOf('newPassword');
  const confirmPassword = valueOf('confirmPassword');

  if (!currentPassword) {
    return toast('Enter your current password');
  }

  if (newPassword.length < 8) {
    return toast('New password needs 8+ characters');
  }

  if (newPassword !== confirmPassword) {
    return toast('Passwords do not match');
  }

  try {
    const result = await apiRequest(
      '/password',
      'PUT',
      {
        currentPassword,
        newPassword
      }
    );

    closeModal();
    toast(result.message || 'Password changed successfully.');

  } catch (error) {
    console.error('Failed to change password:', error);
    toast(error.message || 'Unable to change password.');
  }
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

async function saveInterests() {
  if (!state.user || state.user.access === 'Admin') {
    return;
  }

  const interestsData = {
    orientation: valueOf('orientation'),
    prefSchool: valueOf('prefSchool'),
    sport: valueOf('sport'),
    hobby: valueOf('hobby'),
    family: valueOf('family'),
    goal: valueOf('goal')
  };

  try {
    const result = await apiRequest(
      '/interests',
      'PUT',
      interestsData
    );

    Object.assign(state.user, result.interests);

    state.matches = null;
    state.matchYearFilter = '';
    state.matchUpdatedYear = '';

    await loadMatches();

    closeModal();
    render();

    toast(result.message || 'Interests updated successfully.');

  } catch (error) {
    console.error('Failed to update interests:', error);
    toast(error.message || 'Unable to update interests.');
  }
}


// ============================================================
// 7. TICKETS, FINANCES, PREMIUM
// ============================================================

function renderTickets() {
  const tabs = [
    ['filed', `Filed by me (${tickets.filter((t) => Number(t.reporterId) === Number(state.user.id)).length})`],
    ['against', `Against me (${ticketsAgainst.length})`],
  ];

  const tabButtons = tabs.map(([key, title]) => `
    <button class="${state.ticketTab === key ? 'on' : ''}"
            onclick="state.ticketTab = '${key}'; render()">${title}</button>
  `).join('');

  const header = `
    <div class="head">
      <h2>Tickets</h2>
      <button class="cta" onclick="openFileTicketModal()">File ticket</button>
    </div>
    <div class="tabs">${tabButtons}</div>`;

  if (state.ticketTab === 'against') {
    const cards = ticketsAgainst.map((t, index) => `
      <div class="card" style="--i:${index}">
        <div style="display:flex;justify-content:space-between;gap:8px">
          <b>Ticket #${t.id}</b>
          <span class="badge ${statusClass(t.status)}">${escapeHtml(t.status)}</span>
        </div>
        <div class="mut">${escapeHtml(t.category)} · filed ${escapeHtml(t.date)}${t.resolvedDate ? ` · resolved ${escapeHtml(t.resolvedDate)}` : ''}</div>
        <div style="margin-top:8px">
          <span class="badge ${statusClass(t.action)}">Action: ${escapeHtml(t.action || 'None yet')}</span>
        </div>
      </div>`).join('');

    return `
      ${header}
      <div class="hint">
        <span class="hint-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span>
        <span class="hint-text"><b>Note:</b> These are reports other users filed about you. The reporter's identity and details are kept private.</span>
      </div>
      ${cards || `
        <div class="empty">
          <div class="big">✅</div>
          <p>No tickets have been filed against you.</p>
        </div>`}`;
  }

  const mine = tickets.filter((t) => Number(t.reporterId) === Number(state.user.id));

  const cards = mine.map((t, index) => `
    <div class="card" style="--i:${index}">
      <div style="display:flex;justify-content:space-between;gap:8px">
        <b>Ticket #${t.id}</b>
        <span class="badge ${statusClass(t.status)}">${t.status}</span>
      </div>
      <div class="mut">${t.category} · against ${escapeHtml(nameOf(t.reportedId))} · ${t.date}</div>
      <p style="margin:8px 0">${escapeHtml(t.reason)}</p>
      <span class="badge ${statusClass(t.action)}">Action: ${escapeHtml(t.action || 'None yet')}</span>
    </div>`).join('');

  return `
    ${header}
    ${cards || `
      <div class="empty">
        <div class="big">🎟️</div>
        <p>No tickets yet. Report a profile you are matched with from its page.</p>
      </div>`}`;
}

async function openFileTicketModal() {
  if (!state.user || state.user.access === 'Admin') {
    toast('You cannot file a ticket using this account.');
    return;
  }

  // Load the latest eligible profiles before displaying the form.
  await loadMatches();

  const others = allAvailableMatches
    .filter((user) => Number(user.id) !== Number(state.user.id));

  if (!others.length) {
    toast('There are no eligible profiles available to report.');
    return;
  }

  const options = others.map((user) => `${user.id} · ${user.name}`);

  openModal(`
    <h3>File ticket</h3>

    ${selectField('Profile', 'ticketTarget', options)}
    ${selectField('Category', 'reportCategory', REPORT_CATEGORIES)}

    <label class="f">
      <span>Details</span>
      <textarea id="reportDetails" rows="4"
        placeholder="Describe the issue"></textarea>
    </label>

    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="submitTicketFromForm()">
        File ticket
      </button>
    </div>
  `);
}

function submitTicketFromForm() {
  const selected = valueOf('ticketTarget');
  const reportedId = Number.parseInt(selected, 10);

  if (!Number.isInteger(reportedId)) {
    toast('Please select a profile.');
    return;
  }

  submitReport(reportedId);
}

function renderFinances() {
  const mine = payments.filter(
    (p) => Number(p.userId) === Number(state.user.id)
  );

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
        <li>View more than the three Basic matches</li>
        <li>Access all eligible compatibility matches</li>
        <li>Lifetime Premium status</li>
        <li>Filter matches by school, goal and age</li>
      </ul>
      <b>Secured payment</b>
      <div class="pay">${methodButtons}</div>
      <button class="cta" onclick="buyPremium()">Pay ₱${PREMIUM_PRICE} with ${state.payMethod}</button>
    </div>`;
}

async function buyPremium() {
  if (!state.user || state.user.access === 'Admin') {
    toast('This account cannot purchase Premium.');
    return;
  }

  if (state.user.isPremium) {
    toast('Your account is already Premium.');
    return;
  }

  if (!PAYMENT_METHODS.includes(state.payMethod)) {
    toast('Select a valid payment method.');
    return;
  }

  const button = document.querySelector('.card.pr .cta');
  if (button) {
    button.disabled = true;
    button.textContent = 'Processing...';
  }

  try {
    const result = await apiRequest('/premium/purchase', 'POST', {
      paymentMethod: state.payMethod
    });

    // Update the local account only after backend confirmation.
    state.user.isPremium = true;

    if (result.payment) {
      payments.unshift(normalizePayment(result.payment));
    }

    await loadFinances();

    closeModal();
    render();
    launchConfetti();

    toast(result.message || 'Premium activated successfully.');
  } catch (error) {
    console.error('Premium purchase failed:', error);
    toast(error.message || 'Unable to purchase Premium.');

    if (button) {
      button.disabled = false;
      button.textContent = `Pay ₱${PREMIUM_PRICE} with ${state.payMethod}`;
    }
  }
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
      { key: 'isPremium', label: 'Premium Status'},
      { key: 'access', label: 'Access' },
    ],
    filters: ['accountStatus', 'isPremium', 'access'],
    editable: ['name', 'accountStatus', 'access', 'isPremium'],
  },

  interests: {
    title: 'Interests',
    data: interests,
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

function formatDateTime(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

// Value shown in a table cell (uses the column's format function if it has one)
function cellValue(row, column) {
  // Handle access separately
  if (column.key === 'access') {
    return Number(row.access) === 1 ? 'Admin' : 'User';
  }

  // Handle premium status using the original database value
  if (column.key === 'isPremium') {
    return Number(row.isPremium) === 1 ? 'Premium' : 'Basic';
  }

  const value = column.format
    ? column.format(row)
    : row[column.key];

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (
    value &&
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(value)
  ) {
    return formatDateTime(value);
  }

  return value ?? '—';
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

    ${renderAdminStats()}
    ${renderAdminCharts()}

    <div class="tabs">${tabButtons}</div>

    <div class="hint">
      <span class="hint-text"><b>Tip:</b> Click a column heading to sort the records. Click again to reverse the order, and a third time to clear the sort.</span>
    </div>

    ${content}
  `;
}

function renderAdminTable(tabName) {
  const table = ADMIN_TABLES[tabName];
  const activeFilters = state.adminFilters[tabName] || {};
  const columnFor = (key) => table.columns.find((c) => c.key === key);

  // One dropdown per filterable column, built from the values that exist
  const filterDropdowns = table.filters.map((key) => {
    const column = columnFor(key);
    const values = [...new Set(
      table.data.map((row) => cellValue(row, column))
    )].filter((value) => value !== '—');

    const options = values.map((value) => `
      <option value="${escapeHtml(value)}"
        ${String(activeFilters[key]) === String(value) ? 'selected' : ''}>
        ${escapeHtml(value)}
      </option>
    `).join('');

    return `
      <select onchange="setAdminFilter('${tabName}', '${key}', this.value)">
        <option value="">${column.label}: all</option>
        ${options}
      </select>`;
  }).join('');

  return `
    <div class="fil">
      <input class="search" type="search"
        placeholder="Search ${table.title.toLowerCase()}..."
        value="${escapeHtml(state.adminSearch[tabName] || '')}"
        oninput="setAdminSearch('${tabName}', this.value)">
      ${filterDropdowns}
    </div>
    <div id="adminResults">${renderAdminResults(tabName)}</div>`;
}

// Rows after filters + search (before pagination)
function getAdminRows(tabName) {
  const table = ADMIN_TABLES[tabName];
  const activeFilters = state.adminFilters[tabName] || {};
  const query = (state.adminSearch[tabName] || '').trim().toLowerCase();
  const columnFor = (key) => table.columns.find((c) => c.key === key);

  return table.data.filter((row) => {
    const passesFilters = table.filters.every((key) =>
      !activeFilters[key] || cellValue(row, columnFor(key)) === activeFilters[key]
    );

    if (!passesFilters) return false;
    if (!query) return true;

    return table.columns.some((column) =>
      String(cellValue(row, column)).toLowerCase().includes(query)
    );
  });
}

// Table body + pager. Rendered separately so typing in the search box
// doesn't rebuild the input and lose focus.
function renderAdminResults(tabName) {
  const table = ADMIN_TABLES[tabName];
  const rows = getAdminRows(tabName);

  const totalPages = Math.max(1, Math.ceil(rows.length / ADMIN_PAGE_SIZE));
  const page = Math.min(Math.max(1, state.adminPage[tabName] || 1), totalPages);
  state.adminPage[tabName] = page;

  const start = (page - 1) * ADMIN_PAGE_SIZE;
  const pageRows = rows.slice(start, start + ADMIN_PAGE_SIZE);

  const headerCells = table.columns.map((c) => `<th>${c.label}</th>`).join('');

  const bodyRows = pageRows.map((row, index) => {
    const cells = table.columns.map((column) => {
      const value = cellValue(row, column);

      return column.badge
        ? `<td><span class="badge ${statusClass(value)}">${escapeHtml(value)}</span></td>`
        : `<td class="${column.key === 'reason' ? 'truncate' : ''}" title="${escapeHtml(value)}">${escapeHtml(value)}</td>`;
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

  const shownFrom = rows.length ? start + 1 : 0;
  const shownTo = start + pageRows.length;

  return `
    <div class="tw">
      <table>
        <thead><tr>${headerCells}<th></th></tr></thead>
        <tbody>
          ${bodyRows || `<tr><td colspan="${table.columns.length + 1}" class="mut">No records match.</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="pager">
      <span class="mut">Showing ${shownFrom}–${shownTo} of ${rows.length}</span>
      <div class="btns">
        <button class="ghost sm" ${page <= 1 ? 'disabled' : ''}
                onclick="setAdminPage('${tabName}', ${page - 1})">← Prev</button>
        <span class="mut">Page ${page} of ${totalPages}</span>
        <button class="ghost sm" ${page >= totalPages ? 'disabled' : ''}
                onclick="setAdminPage('${tabName}', ${page + 1})">Next →</button>
      </div>
    </div>`;
}

function refreshAdminResults(tabName) {
  const box = document.getElementById('adminResults');
  if (box) box.innerHTML = renderAdminResults(tabName);
}

function setAdminSearch(tabName, value) {
  state.adminSearch[tabName] = value;
  state.adminPage[tabName] = 1;
  refreshAdminResults(tabName);
  state.adminSelected[tabName] = [];
}

function setAdminPage(tabName, page) {
  state.adminPage[tabName] = page;
  refreshAdminResults(tabName);
}

function setAdminFilter(tabName, key, value) {
  state.adminFilters[tabName] = { ...(state.adminFilters[tabName] || {}), [key]: value };
  state.adminSelected[tabName] = [];
  render();
}

function renderAdminStats() {
  const peso = (n) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const members = users.filter((u) => Number(u.access) !== 1);
  const premium = members.filter((u) => Number(u.isPremium) === 1).length;
  const premiumPct = members.length ? Math.round((premium / members.length) * 100) : 0;
  const notActive = members.filter((u) => u.accountStatus !== 'Active').length;
  const unresolved = tickets.filter((t) => t.status !== 'Resolved').length;

  const thisMonth = TODAY.slice(0, 7);
  const paid = payments.filter((p) => p.status === 'Paid');
  const sum = (list) => list.reduce((total, p) => total + Number(p.amount || 0), 0);
  const monthRevenue = sum(paid.filter((p) => String(p.date || '').slice(0, 7) === thisMonth));

  const cards = [
    { label: 'Total users', value: members.length, sub: `${notActive} not active` },
    { label: 'Premium users', value: premium, sub: `${premiumPct}% of users` },
    { label: 'Unresolved tickets', value: unresolved, sub: `${tickets.length} total` },
    { label: 'Revenue this month', value: peso(monthRevenue), sub: 'Paid payments only' },
    { label: 'Total revenue', value: peso(sum(paid)), sub: `${paid.length} paid payments` },
  ];

  return `
    <div class="stats">
      ${cards.map((c, i) => `
        <div class="stat" style="--i:${i}">
          <div class="stat-label">${c.label}</div>
          <div class="stat-num">${c.value}</div>
          <div class="stat-sub">${c.sub}</div>
        </div>`).join('')}
    </div>`;
}

// View: show every field of one record
function viewRecord(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table?.data.find(
    (r) => Number(r.id) === Number(id)
  );

  if (!record) {
    toast('Record not found.');
    return;
  }

  const lines = Object.entries(record)
    .map(([key, value]) => `
      <b>${escapeHtml(key)}</b>
      <span>${escapeHtml(value ?? '—')}</span>
    `)
    .join('');

  openModal(`
    <h3>Record #${id}</h3>
    <div class="kv">${lines}</div>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Close</button>
    </div>
  `);
}

// ---------- Sorting ----------
function sortValue(row, column) {
  if (column.key === 'access' || column.key === 'isPremium') return Number(row[column.key]) || 0;
  return row[column.key];
}

// Rows after filters + search + sort (before pagination)
function getAdminRows(tabName) {
  const table = ADMIN_TABLES[tabName];
  const activeFilters = state.adminFilters[tabName] || {};
  const query = (state.adminSearch[tabName] || '').trim().toLowerCase();
  const columnFor = (key) => table.columns.find((c) => c.key === key);

  const rows = table.data.filter((row) => {
    const passesFilters = table.filters.every((key) =>
      !activeFilters[key] || cellValue(row, columnFor(key)) === activeFilters[key]
    );

    if (!passesFilters) return false;
    if (!query) return true;

    return table.columns.some((column) =>
      String(cellValue(row, column)).toLowerCase().includes(query)
    );
  });

  const sort = state.adminSort[tabName];
  const sortColumn = sort && columnFor(sort.key);

  if (sortColumn) {
    const direction = sort.dir === 'desc' ? -1 : 1;
    const isEmpty = (v) => v === null || v === undefined || v === '';

    rows.sort((x, y) => {
      const a = sortValue(x, sortColumn);
      const b = sortValue(y, sortColumn);

      // Empty values always go last
      if (isEmpty(a) || isEmpty(b)) return isEmpty(a) === isEmpty(b) ? 0 : isEmpty(a) ? 1 : -1;
      if (typeof a === 'number' && typeof b === 'number') return (a - b) * direction;

      return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }) * direction;
    });
  }

  return rows;
}

// Click cycle: ascending, descending, off
function setAdminSort(tabName, key) {
  const current = state.adminSort[tabName];

  if (!current || current.key !== key) state.adminSort[tabName] = { key, dir: 'asc' };
  else if (current.dir === 'asc') state.adminSort[tabName] = { key, dir: 'desc' };
  else delete state.adminSort[tabName];

  state.adminPage[tabName] = 1;
  refreshAdminResults(tabName);
}

// ---------- Paging + selection helpers ----------
function getAdminPageRows(tabName) {
  const rows = getAdminRows(tabName);
  const totalPages = Math.max(1, Math.ceil(rows.length / ADMIN_PAGE_SIZE));
  const page = Math.min(Math.max(1, state.adminPage[tabName] || 1), totalPages);
  state.adminPage[tabName] = page;

  const start = (page - 1) * ADMIN_PAGE_SIZE;
  return { rows, pageRows: rows.slice(start, start + ADMIN_PAGE_SIZE), page, totalPages, start };
}

// Selected ids that still exist in the table
function selectedIds(tabName) {
  const present = new Set(ADMIN_TABLES[tabName].data.map((r) => Number(r.id)));
  return (state.adminSelected[tabName] || []).filter((id) => present.has(id));
}

// Table body + pager (rendered separately so typing in search keeps focus)
function renderAdminResults(tabName) {
  const table = ADMIN_TABLES[tabName];
  const { rows, pageRows, page, totalPages, start } = getAdminPageRows(tabName);
  const selected = selectedIds(tabName);
  const sort = state.adminSort[tabName];
  const allChecked = pageRows.length > 0 && pageRows.every((r) => selected.includes(Number(r.id)));

  const headerCells = table.columns.map((c) => {
    const arrow = sort?.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
    return `<th class="sortable" onclick="setAdminSort('${tabName}', '${c.key}')">${c.label}${arrow}</th>`;
  }).join('');

  const bodyRows = pageRows.map((row, index) => {
    const cells = table.columns.map((column) => {
      const value = cellValue(row, column);

      return column.badge
        ? `<td><span class="badge ${statusClass(value)}">${escapeHtml(value)}</span></td>`
        : `<td class="${column.key === 'reason' ? 'truncate' : ''}" title="${escapeHtml(value)}">${escapeHtml(value)}</td>`;
    }).join('');

    return `
      <tr style="--i:${index}">
        <td><input type="checkbox" class="row-check"
              ${selected.includes(Number(row.id)) ? 'checked' : ''}
              onchange="toggleRowSelect('${tabName}', ${row.id}, this.checked)"
              aria-label="Select row ${row.id}"></td>
        ${cells}
        <td>
          <button class="ghost sm" onclick="viewRecord('${tabName}', ${row.id})">View</button>
          <button class="ghost sm" onclick="openEditModal('${tabName}', ${row.id})">Edit</button>
          <button class="ghost sm bad" onclick="confirmDelete('${tabName}', ${row.id})">Delete</button>
        </td>
      </tr>`;
  }).join('');

  const shownFrom = rows.length ? start + 1 : 0;
  const shownTo = start + pageRows.length;

  return `
    <div id="bulkBar">${renderBulkBar(tabName)}</div>
    <div class="tw">
      <table>
        <thead>
          <tr>
            <th><input type="checkbox" id="selectAllBox" ${allChecked ? 'checked' : ''}
                  onchange="toggleSelectAll('${tabName}', this.checked)"
                  aria-label="Select all rows on this page"></th>
            ${headerCells}
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${bodyRows || `<tr><td colspan="${table.columns.length + 2}" class="mut">No records match.</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="pager">
      <span class="mut">Showing ${shownFrom}–${shownTo} of ${rows.length}</span>
      <div class="btns">
        <button class="ghost sm" ${page <= 1 ? 'disabled' : ''}
                onclick="setAdminPage('${tabName}', ${page - 1})">← Prev</button>
        <span class="mut">Page ${page} of ${totalPages}</span>
        <button class="ghost sm" ${page >= totalPages ? 'disabled' : ''}
                onclick="setAdminPage('${tabName}', ${page + 1})">Next →</button>
      </div>
    </div>`;
}

// ---------- Bulk actions ----------
const BULK_STATUS = {
  profiles: { label: 'Account status', options: ['Active', 'Inactive', 'On-hold', 'Banned'] },
  tickets:  { label: 'Ticket status',  options: ['Open', 'Pending', 'Resolved'] },
  finances: { label: 'Payment status', options: ['Paid', 'Pending', 'Failed', 'Refunded'] },
};

function renderBulkBar(tabName) {
  const count = selectedIds(tabName).length;
  if (!count) return '';

  const config = BULK_STATUS[tabName];
  const statusControls = config ? `
    <select id="bulkStatus" aria-label="${config.label}">
      ${config.options.map((o) => `<option>${escapeHtml(o)}</option>`).join('')}
    </select>
    <button class="ghost sm" onclick="confirmBulkStatus('${tabName}')">Apply status</button>` : '';

  return `
    <div class="bulk">
      <b>${count} selected</b>
      ${statusControls}
      <button class="ghost sm bad" onclick="confirmBulkDelete('${tabName}')">Delete selected</button>
      <button class="ghost sm" onclick="clearSelection('${tabName}')">Clear</button>
    </div>`;
}

// Updates the bar and header checkbox without redrawing the table
function updateBulkBar(tabName) {
  const bar = document.getElementById('bulkBar');
  const previousStatus = document.getElementById('bulkStatus')?.value;

  if (bar) {
    bar.innerHTML = renderBulkBar(tabName);
    const select = document.getElementById('bulkStatus');
    if (select && previousStatus) select.value = previousStatus;
  }

  const box = document.getElementById('selectAllBox');
  if (box) {
    const selected = selectedIds(tabName);
    const pageIds = getAdminPageRows(tabName).pageRows.map((r) => Number(r.id));
    box.checked = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  }
}

function toggleRowSelect(tabName, id, checked) {
  const current = new Set(selectedIds(tabName));
  if (checked) current.add(Number(id)); else current.delete(Number(id));
  state.adminSelected[tabName] = [...current];
  updateBulkBar(tabName);
}

function toggleSelectAll(tabName, checked) {
  const pageIds = getAdminPageRows(tabName).pageRows.map((r) => Number(r.id));
  const current = new Set(selectedIds(tabName));
  pageIds.forEach((id) => (checked ? current.add(id) : current.delete(id)));
  state.adminSelected[tabName] = [...current];

  document.querySelectorAll('#adminResults .row-check').forEach((box) => { box.checked = checked; });
  updateBulkBar(tabName);
}

function clearSelection(tabName) {
  state.adminSelected[tabName] = [];
  document.querySelectorAll('#adminResults .row-check').forEach((box) => { box.checked = false; });
  updateBulkBar(tabName);
}

// Re-sends each record with its existing values plus the new status,
// so the existing PUT routes (and their validation) are reused as-is.
function bulkStatusPayload(tabName, record, status) {
  if (tabName === 'profiles') {
    return {
      name: record.name,
      accountStatus: status,
      access: Number(record.access) === 1 ? 1 : 0,
      isPremium: Number(record.isPremium) === 1
    };
  }

  if (tabName === 'tickets') {
    return { status, action: record.action || '', reason: record.reason };
  }

  return { amount: record.amount, status, method: record.method }; // finances
}

function confirmBulkStatus(tabName) {
  const status = valueOf('bulkStatus');
  const count = selectedIds(tabName).length;
  const note = tabName === 'tickets' && status === 'Resolved'
    ? 'Reporters will be notified.'
    : 'This updates every selected record.';

  openModal(`
    <h3>Set ${count} record(s) to ${escapeHtml(status)}?</h3>
    <p class="mut">${note}</p>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="runBulkStatus('${tabName}', '${status}')">Apply</button>
    </div>`);
}

function confirmBulkDelete(tabName) {
  const count = selectedIds(tabName).length;

  openModal(`
    <h3>Delete ${count} record(s)?</h3>
    <p class="mut">This cannot be undone.${tabName === 'profiles' ? ' Profiles are deleted together with their tickets, payments and interests.' : ''}</p>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="runBulkDelete('${tabName}')">Delete</button>
    </div>`);
}

function runBulkStatus(tabName, status) {
  return runBulk(tabName, (id, record) =>
    apiRequest(`/admin/${tabName}/${id}`, 'PUT', bulkStatusPayload(tabName, record, status)));
}

function runBulkDelete(tabName) {
  return runBulk(tabName, (id) => apiRequest(`/admin/${tabName}/${id}`, 'DELETE'));
}

// One request per record; failures are counted instead of stopping the batch.
// An admin's own profile is always skipped.
async function runBulk(tabName, makeRequest) {
  const table = ADMIN_TABLES[tabName];
  const ids = selectedIds(tabName);
  let done = 0;
  let skipped = 0;

  for (const id of ids) {
    const record = table.data.find((r) => Number(r.id) === id);

    if (!record || (tabName === 'profiles' && id === Number(state.user.id))) {
      skipped++;
      continue;
    }

    try {
      await makeRequest(id, record);
      done++;
    } catch (error) {
      console.error(`Bulk action failed for ${tabName} #${id}:`, error);
      skipped++;
    }
  }

  state.adminSelected[tabName] = [];
  closeModal();
  await loadAdminData();

  toast(skipped
    ? `${done} updated, ${skipped} skipped (your own account or errors).`
    : `${done} record(s) updated.`);
}

function countBy(list, getKey) {
  const counts = {};
  list.forEach((item) => {
    const key = getKey(item);
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function renderBarList(entries) {
  if (!entries.length) return '<div class="mut">No data yet.</div>';

  const peak = Math.max(...entries.map(([, n]) => n), 1);

  return entries.map(([label, n]) => `
    <div class="hbar">
      <span class="hl" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
      <div class="bar" style="--w:${((n / peak) * 100).toFixed(1)}%"><i></i></div>
      <b>${n}</b>
    </div>`).join('');
}

function renderAdminCharts() {
  const members = users.filter((u) => Number(u.access) !== 1);

  // Paid revenue for the last 6 months
  const [year, month] = TODAY.split('-').map(Number);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(year, month - 1 - (5 - i), 1);
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-PH', { month: 'short' }),
      total: 0
    };
  });

  payments.filter((p) => p.status === 'Paid').forEach((p) => {
    const slot = months.find((m) => m.key === String(p.date || '').slice(0, 7));
    if (slot) slot.total += Number(p.amount || 0);
  });

  const peak = Math.max(...months.map((m) => m.total), 1);

  const columns = months.map((m) => `
    <div class="col" title="${m.label}: ₱${m.total.toLocaleString('en-PH')}">
      <span class="cv">₱${m.total.toLocaleString('en-PH')}</span>
      <div class="cplot"><div class="cbar" style="--h:${((m.total / peak) * 100).toFixed(1)}%"></div></div>
      <span class="cl">${m.label}</span>
    </div>`).join('');

  const bySchool = countBy(members, (u) => u.school || 'Not specified').slice(0, 6);
  const byCategory = countBy(tickets, (t) => t.category || 'Other');

  return `
    <div class="charts">
      <div class="chart">
        <h4>Revenue, last 6 months</h4>
        <div class="cols">${columns}</div>
      </div>
      <div class="chart">
        <h4>Users by school</h4>
        ${renderBarList(bySchool)}
      </div>
      <div class="chart">
        <h4>Tickets by category</h4>
        ${renderBarList(byCategory)}
      </div>
    </div>`;
}

// Dropdown choices for a field in the Update form (null = plain text box)
function editOptionsFor(tabName, key) {
  if (key === 'action') return null;

  if (key === 'access' && tabName === 'profiles') {
    return ['User', 'Admin'];
  }

  if (key === 'status' && tabName === 'finances') {
    return ['Paid', 'Pending', 'Failed', 'Refunded'];
  }

  if (key === 'method' && tabName === 'finances') {
    return ['Credit Card', 'Debit Card', 'E-Wallet', 'Online'];
  }

  if (key === 'status' && tabName === 'tickets') {
    return ['Open', 'Pending', 'Resolved'];
  }

  if (key === 'isPremium') {
    return ['Premium', 'Basic'];
  }

  return FIELD_OPTIONS[key] || null;
}

// Update: form built from the table's `editable` list
function openEditModal(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table.data.find(
    (r) => Number(r.id) === Number(id)
  );

  if (!record) {
    toast('Record not found.');
    return;
  }

  const fields = table.editable.map((key) => {
    const options = editOptionsFor(tabName, key);
    if (key === 'access') {
      return selectField(
        'Access',
        `edit_${key}`,
        options,
        Number(record.access) === 1 ? 'Admin' : 'User'
      );
    }
    if (key === 'isPremium') {
      return selectField('Premium', `edit_${key}`, options, Number(record.isPremium) === 1 ? 'Premium' : 'Basic');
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

async function saveEdit(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table?.data.find(
    (row) => Number(row.id) === Number(id)
  );

  if (!record) {
    toast('Record not found.');
    return;
  }

  let data = {};

  if (tabName === 'profiles') {
    const name = valueOf('edit_name').trim();

    if (!name) {
      toast('Display name cannot be empty.');
      return;
    }

    data = {
      name,
      accountStatus: valueOf('edit_accountStatus'),
      access: valueOf('edit_access'),
      isPremium: valueOf('edit_isPremium') === 'Premium'
    };
  }

  if (tabName === 'interests') {
    data = {
      orientation: valueOf('edit_orientation'),
      prefSchool: valueOf('edit_prefSchool'),
      sport: valueOf('edit_sport'),
      hobby: valueOf('edit_hobby'),
      family: valueOf('edit_family'),
      goal: valueOf('edit_goal')
    };
  }

  if (tabName === 'finances') {
    const amount = Number(valueOf('edit_amount'));

    if (!Number.isFinite(amount) || amount < 0) {
      toast('Enter a valid payment amount.');
      return;
    }

    data = {
      amount,
      status: valueOf('edit_status'),
      method: valueOf('edit_method')
    };
  }

  if (tabName === 'tickets') {
    const reason = valueOf('edit_reason').trim();

    if (!reason) {
      toast('Ticket reason cannot be empty.');
      return;
    }

    data = {
      status: valueOf('edit_status'),
      action: valueOf('edit_action').trim(),
      reason
    };
  }

  try {
    await apiRequest(`/admin/${tabName}/${id}`, 'PUT', data);

    await loadAdminData();
    closeModal();

    toast(`${table.title.slice(0, -1)} updated successfully.`);
  } catch (error) {
    console.error(`Failed to update ${tabName}:`, error);
    toast(error.message || `Unable to update ${tabName}.`);
  }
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

async function deleteRecord(tabName, id) {
  if (!ADMIN_TABLES[tabName]) {
    toast('Invalid record type.');
    return;
  }

  try {
    await apiRequest(`/admin/${tabName}/${id}`, 'DELETE');

    await loadAdminData();
    closeModal();

    toast('Record deleted successfully.');
  } catch (error) {
    console.error(`Failed to delete ${tabName}:`, error);
    toast(error.message || 'Unable to delete record.');
  }
}

// ============================================================
// REPORTS
// ============================================================

const MATCH_FIELD_LABELS = {
  preferred_school: 'School',
  relationship_goals: 'Goal',
  sport: 'Sport',
  hobby: 'Hobby',
  family_preferences: 'Family',
};

function openMatchReportModal() {
  const members = users.filter((u) => Number(u.access) !== 1);

  if (!members.length) {
    toast('No user profiles available.');
    return;
  }

  const userOptions = members.map((u) => `${u.id} · ${u.name}`);
  const selectedUser = userOptions.find((o) => o.startsWith(`${state.matchReport.userId} ·`));

  const years = [...new Set([
    String(new Date().getFullYear()),
    ...interests.map((i) => String(i.updatedDate || '').slice(0, 4)).filter(Boolean)
  ])].sort((a, b) => Number(b) - Number(a));

  openModal(`
    <h3>Generate Match Compatibility Report</h3>
    <p class="mut">Choose a user and, optionally, when the matched profiles last updated their interests.</p>

    ${selectField('User', 'matchReportUser', userOptions, selectedUser)}

    <div class="g2">
      ${selectField('Year', 'matchReportYear', ['All', ...years], state.matchReport.year || 'All')}
      ${selectField('Month', 'matchReportMonth', ['All', ...Array.from({ length: 12 }, (_, i) => i + 1)], state.matchReport.month || 'All')}
    </div>

    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="confirmGenerateReport()">Generate</button>
    </div>
  `);
}

async function confirmMatchReport() {
  const userId = Number.parseInt(valueOf('matchReportUser'), 10);
  const year = valueOf('matchReportYear');
  const month = valueOf('matchReportMonth');

  if (!Number.isInteger(userId)) {
    toast('Please select a user.');
    return;
  }

  if (month !== 'All' && year === 'All') {
    toast('Select a year to filter by month.');
    return;
  }

  const params = new URLSearchParams();
  if (year !== 'All') params.set('year', year);
  if (month !== 'All') params.set('month', month);
  const query = params.toString() ? `?${params}` : '';

  try {
    const result = await apiRequest(`/admin/matches/${userId}${query}`);

    state.matchReport = {
      userId,
      year: year === 'All' ? '' : year,
      month: month === 'All' ? '' : month,
      matches: result.matches || [],
    };
    state.reportGenerated.matches = true;

    closeModal();
    render();
  } catch (error) {
    console.error('Failed to generate match report:', error);
    toast(error.message || 'Unable to generate match report.');
  }
}

function renderMatchReport() {
  const { userId, year, month, matches } = state.matchReport;

  const period = year
    ? (month ? `${year}-${String(month).padStart(2, '0')}` : year)
    : 'All dates';

  const average = matches.length
    ? matches.reduce((sum, m) => sum + Number(m.compatibilityScore || 0), 0) / matches.length
    : 0;

  const rows = matches.map((m, index) => {
    const traits = (m.matched_fields || [])
      .filter((field) => MATCH_FIELD_LABELS[field])
      .map((field) => MATCH_FIELD_LABELS[field])
      .join(', ') || '—';

    return `
      <tr style="--i:${index}">
        <td>${index + 1}</td>
        <td>${escapeHtml(m.id)}</td>
        <td>${escapeHtml(m.name)}</td>
        <td><b>${Number(m.compatibilityScore).toFixed(2)}%</b></td>
        <td>${m.compatibilityPoints}/9</td>
        <td class="truncate" title="${escapeHtml(traits)}">${escapeHtml(traits)}</td>
        <td>${escapeHtml(m.updatedDate || '—')}</td>
      </tr>`;
  }).join('');

  return `
    <div class="card">
      <b>Matches for #${escapeHtml(userId)} · ${escapeHtml(nameOf(userId))}</b>
      <div class="mut">
        Interests last updated: ${escapeHtml(period)} ·
        ${matches.length} match(es) · average score ${average.toFixed(2)}%
      </div>
    </div>

    <div class="tw">
      <table>
        <thead>
          <tr>
            <th>Rank</th><th>User ID</th><th>Name</th><th>Score</th>
            <th>Points</th><th>Matching traits</th><th>Interests Updated</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="7" class="mut">No matches found for this user and period.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

function renderReports() {
  const reportTabs = [
    ['monthly', 'Monthly Premium Subscriptions'],
    ['incidents', 'Profile Incidents'],
    ['matches', 'Match Compatibility'],
  ];

  const tabButtons = reportTabs.map(([key, title]) => `
    <button class="${state.reportTab === key ? 'on' : ''}"
            onclick="state.reportTab = '${key}'; render()">
      ${title}
    </button>
  `).join('');

  return `
    <div class="head">
      <h2>Reports</h2>
      <button class="cta" onclick="generateReport()">Generate Report</button>
    </div>

    <div class="tabs">${tabButtons}</div>
    ${renderReportContent()}
  `;
}

function renderReportContent() {
  if (!state.reportGenerated[state.reportTab]) {
    const labels = {
      monthly: 'monthly premium',
      incidents: 'incident',
      matches: 'match compatibility',
    };

    return `
      <div class="empty">
        <div class="big">📊</div>
        <p>Click Generate Report to view ${labels[state.reportTab]} records.</p>
      </div>`;
  }

  if (state.reportTab === 'monthly') return renderMonthlyReport();
  if (state.reportTab === 'incidents') return renderIncidentsReport();
  return renderMatchReport();
}

function generateReport() {
  if (state.reportTab === 'matches') { openMatchReportModal(); return; }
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
        ${selectField('Year','selectedYear',['All',...new Set(tickets.map((t) => t.resolvedDate?.slice(0, 4)).filter(Boolean))],state.incidentFilter.year || 'All')}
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
  if (state.reportTab === 'matches') { confirmMatchReport(); return; }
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
  const paid = payments.filter((payment) => {
    const date = String(payment.date || '').slice(0, 10);

    return (
      payment.purpose === 'Premium' &&
      payment.status === 'Paid' &&
      date.startsWith(state.reportMonth)
    );
  });

  const total = paid.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const rows = paid.map((payment, index) => `
    <tr style="--i:${index}">
      <td>${escapeHtml(payment.userId)}</td>
      <td>${escapeHtml(payment.id)}</td>
      <td>₱${Number(payment.amount).toFixed(2)}</td>
      <td>${escapeHtml(payment.method)}</td>
    </tr>
  `).join('');

  return `
    <div class="fil">
      <input type="month"
        value="${escapeHtml(state.reportMonth)}"
        onchange="state.reportMonth = this.value; render()">
    </div>

    <div class="tw">
      <table>
        <thead>
          <tr>
            <th>User ID</th>
            <th>Payment ID</th>
            <th>Amount</th>
            <th>Method</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="4" class="mut">No subscriptions this month.</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="card">
      <b>Total: ₱${total.toFixed(2)}</b>
      <div class="mut">${paid.length} premium subscription(s)</div>
    </div>
  `;
}

// REPORT: ticket incidents, ordered by category, filtered by day/month/year
function renderIncidentsReport() {
  const filter = state.incidentFilter;

  const matching = tickets
    .filter((t) => {
      if (t.status !== 'Resolved' || !t.resolvedDate || String(t.reportedId) !== String(filter.userId)) return false;

      const [year, month, day] = String(t.resolvedDate).slice(0, 10).split('-');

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
      <td class="truncate" title="${escapeHtml(t.reason)}">${escapeHtml(t.reason)}</td>
      <td class="truncate" title="${escapeHtml(t.action)}">${escapeHtml(t.action)}</td>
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

async function checkSession() {
  try {
    const result = await apiRequest('/me');

    if (result.user) {
      state.user = result.user;

      if (state.user.access === 'Admin') {
        state.page = 'admin';
        await loadAdminData();
      } else {
        state.page = 'home';
      }

      if (state.user.access !== 'Admin') {
        await Promise.all([
          loadInterests(),
          loadMatches(),
          loadTickets(),
          loadFinances()
        ]);
      }
    }
  } catch (error) {
    console.error('Session check failed:', error);
    state.user = null;
  }

  render();
}

loadSavedTheme();
checkSession();
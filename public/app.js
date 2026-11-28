// ============================================================================
// Sulyap front end
//
// A campus-first compatibility dating app. This single file holds the whole
// browser side: rendering, state, and calls to the backend API.
//
// Sections:
//    1. Constants                  (dropdown choices, limits, field options)
//    2. App state                  (record arrays + the `state` object)
//    3. API layer                  (apiRequest wrapper around fetch)
//    4. Small helpers              (DOM, escaping, icons, toast, modal, forms,
//                                   formatting, theme switch, confetti)
//    5. Rendering shell            (sidebar, page switching, account menu)
//    6. Auth                       (log in, 2-step sign up)
//    7. Profile and matches        (profile card, interests, password, matching)
//    8. Tickets, finances, premium (user-facing pages)
//    9. Admin dashboard            (generic CRUD tables)
//   10. Reports                    (monthly premium + profile incidents)
//   11. Start                      (session check and boot)
//
// Conventions:
//   - Every page is a function returning an HTML string. `render()` redraws the
//     whole screen from `state`, so change state first, then call render().
//   - The record arrays (users, payments, ...) are never reassigned. They are
//     refilled in place with replaceArray(), because ADMIN_TABLES holds
//     references to them.
//   - Functions are called from inline onclick="..." attributes, so they must
//     stay global.
// ============================================================================

"use strict";


// ============================================================================
// 1. CONSTANTS
// ============================================================================

// ---------- Dropdown choices (shared by sign up, profile and admin forms) ----------
const ORIENTATIONS = ['Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual'];
const SCHOOLS = [
  'DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA',
  'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS',
];
const SPORTS = [
  'Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis', 'Swimming',
  'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others',
];
const HOBBIES = [
  'Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music',
  'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others',
];
const FAMILY_PREFS = ['No Children', 'Want Children', 'Undecided', 'Fur Parent'];
const GOALS = ['Long-term', 'Casual', 'Any'];
const PAYMENT_METHODS = ['Credit Card', 'Debit Card', 'E-Wallet', 'Online'];
const REPORT_CATEGORIES = ['Abuse/Harrasment', 'Sexual Harassment', 'Inappropriate Name', 'Racism/Sexism', 'Other'];

// ---------- Business rules ----------
const PREMIUM_PRICE = 299.00;
const BASIC_MATCH_LIMIT = 3;   // how many matches a Basic account can see

// Today's date as YYYY-MM-DD
const TODAY = (() => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
})();

// Fixed options used by the admin "Update" form. A field listed here is drawn
// as a dropdown, anything else becomes a plain text box (see editOptionsFor).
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


// ============================================================================
// 2. APP STATE
// ============================================================================

// ---------- Records loaded from the backend ----------
// Start empty and are filled by the load* functions. Never reassign these.
let users = [];
let payments = [];
let tickets = [];
let interests = [];
let availableMatches = [];      // matches for the currently selected reporting year
let allAvailableMatches = [];   // every eligible match, unfiltered

// ---------- UI state ----------
const state = {
  user: null,                   // the logged-in user object
  page: 'home',                 // home | matches | tickets | finances | premium | admin | reports
  authMode: 'login',            // login | signup1 | signup2
  signupDraft: {},              // step 1 answers while signing up
  matches: null,                // null until "Generate matches" is clicked
  matchYearFilter: '',
  matchUpdatedYear: '',
  payMethod: 'Credit Card',
  adminTab: 'profiles',
  reportTab: 'monthly',
  reportGenerated: {},
  adminFilters: {},             // { tabName: { column: value } }
  reportMonth: '2026-11',
  incidentFilter: { userId: '', year: '', month: '', day: '' },
};

// Refills an array in place so every reference to it stays valid
function replaceArray(target, records) {
  target.splice(0, target.length, ...records);
}


// ============================================================================
// 3. API LAYER
// ============================================================================

const API_URL = 'http://127.0.0.1:6767/api';

// Calls the backend and returns the parsed JSON. Throws an Error with a
// readable message on network failure or a non-2xx response.
async function apiRequest(endpoint, method = 'GET', data = null) {
  const options = { method, credentials: 'include', headers: { Accept: 'application/json' } };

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


// ============================================================================
// 4. SMALL HELPERS
// ============================================================================

// ---------- DOM and lookups ----------
const $ = (selector) => document.querySelector(selector);
const valueOf = (id) => document.getElementById(id).value;

// Display name for a user id, looked up in the admin list or the match list
const nameOf = (userId) => {
  const user = users.find((u) => Number(u.id) === Number(userId))
    || availableMatches.find((u) => Number(u.id) === Number(userId));

  return user?.name || 'deleted user';
};

// Stops user-typed text from being read as HTML (e.g. the name "sir OLI <3333")
function escapeHtml(text) {
  const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return String(text).replace(/[&<>"]/g, (char) => replacements[char]);
}

// ---------- Data normalising ----------
// The backend may send status/purpose as booleans, 0/1 or words. This turns
// them into the words the UI expects ('Paid' / 'Pending', 'Premium' / 'Other').
function normalizePayment(payment) {
  const paid = payment.status === true || payment.status === 1 || payment.status === '1' || payment.status === 'Paid';
  const premium = payment.purpose === true || payment.purpose === 1 || payment.purpose === '1' || payment.purpose === 'Premium';

  return {
    ...payment,
    amount: Number(payment.amount) || 0,
    status: paid ? 'Paid' : (payment.status || 'Pending'),
    purpose: premium ? 'Premium' : (payment.purpose || 'Other'),
  };
}

// ---------- Icons and logo ----------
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

// ---------- Toast and modal ----------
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

// ---------- Form inputs ----------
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

// ---------- Display formatting ----------
// Colored circle with the first letter of the name
function avatar(user, sizeClass = '') {
  const id = Number(user?.id) || 0;
  const name = String(user?.name || 'U');
  const hue = (id * 47) % 360;

  return `
    <div class="av ${sizeClass}" style="background:linear-gradient(135deg,hsl(${hue} 90% 62%),var(--pk))">
      ${escapeHtml(name[0].toUpperCase())}
    </div>`;
}

// "F · 2007 · DLSU"
function metaLine(user) {
  return [user.gender || 'Not specified', user.birthYear ?? '—', user.school || 'Not specified'].join(' · ');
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

// Compatibility score from 1 to 5 based on how many interests line up.
// Note: the live score now comes from the backend (compatibilityScore), so
// nothing currently calls this. It is kept as the original client-side version.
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
      { duration: 800, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  });
}

// Applies the saved theme (if any) before the first render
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
    <button class="theme-row ${isLight ? 'on' : ''}" onclick="toggleTheme()" aria-pressed="${isLight}" title="Light mode">
      <span class="lbl">Light mode</span>
      <span class="track"><span class="knob"></span></span>
    </button>`;
}

// ---------- Effects ----------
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


// ============================================================================
// 5. RENDERING SHELL
// ============================================================================

// Sidebar entries. render() filters these by role (see below).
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

  // Admins see Dashboard and Reports. Regular users never see admin pages.
  const navItems = NAV_ITEMS.filter((item) => {
    return isAdmin ? ['admin', 'reports'].includes(item.page) : !['admin', 'reports'].includes(item.page);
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

// Picks the page function that matches state.page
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

// Right-hand column: just the Premium upsell for Basic users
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
      ${state.user.access !== 'Admin' ? `<button class="ghost" onclick="openInterestsModal()">Update interests</button>` : ''}
      <button class="ghost bad" onclick="logOut()">Log out</button>
    </div>`);
}

// Ends the session on the backend, then wipes every bit of local data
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

  render();
}


// ============================================================================
// 6. AUTH (log in + 2-step sign up)
// ============================================================================

// Full-screen login / sign up layout: pink hero panel on the left, form on the right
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

// The form changes with state.authMode: login, signup1 (account), signup2 (interests)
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

// Logs in, then loads whatever the role needs (admin data or user data)
async function handleLogin() {
  const email = valueOf('email').trim().toLowerCase();
  const password = valueOf('password');

  if (!email || !password) {
    toast('Enter your email and password');
    return;
  }

  try {
    const result = await apiRequest('/login', 'POST', { email, password });

    state.user = result.user;
    await loadInterests();

    if (state.user.access !== 'Admin') {
      await Promise.all([loadMatches(), loadTickets(), loadFinances()]);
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

// Sign up step 1: validate the account details and keep them in signupDraft
function handleSignupStep1() {
  const email = valueOf('email').trim().toLowerCase();
  const name = valueOf('displayName').trim();
  const password = valueOf('password');
  const birthYear = Number(valueOf('birthYear'));

  if (!email.includes('@') || password.length < 8 || !name) {
    toast('Add a valid email, an 8+ character password and a name');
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
    school: valueOf('school'),
  };

  setAuthMode('signup2');
}

// Sign up step 2: send everything to the backend, then log the new user in
async function handleSignupDone() {
  const d = state.signupDraft;

  const interestsData = {
    orientation: valueOf('orientation'),
    prefSchool: valueOf('prefSchool'),
    sport: valueOf('sport'),
    hobby: valueOf('hobby'),
    family: valueOf('family'),
    goal: valueOf('goal'),
  };

  try {
    const result = await apiRequest('/signup', 'POST', { ...d, interests: interestsData });
    const loginResult = await apiRequest('/login', 'POST', { email: d.email, password: d.password });

    state.user = loginResult.user;
    await loadInterests();
    await Promise.all([loadMatches(), loadTickets(), loadFinances()]);
    state.matches = null;
    state.page = 'home';
    state.signupDraft = {};

    render();
    toast('Welcome to Sulyap');
  } catch (error) {
    toast(error.message || 'Unable to create account');
  }
}


// ============================================================================
// 7. PROFILE AND MATCHES
// ============================================================================

// ---------- Profile: loading and saving ----------
async function loadProfile() {
  try {
    const result = await apiRequest('/profile');

    state.user = { ...state.user, ...result.profile };

    render();
  } catch (error) {
    toast(error.message || 'Unable to load profile.');
  }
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
    const result = await apiRequest('/profile', 'PUT', { name, gender, school });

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

// ---------- Profile: display ----------
// Profile header card. `isOwn` decides which buttons show.
function renderProfileCard(user, isOwn) {
  const tags = [
    user.orientation,
    user.prefSchool ? `${user.prefSchool} preferred` : null,
    user.sport,
    user.hobby,
    user.family,
    user.goal,
  ]
    .filter(Boolean)
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join('');

  const badgeText = user.access === 'Admin' ? 'Admin' : (user.isPremium ? 'Premium' : 'Basic');

  const buttons = isOwn
    ? `
      <button class="ghost" onclick="openEditProfileModal()">Edit profile</button>
      ${state.user.access !== 'Admin' ? `<button class="ghost" onclick="openInterestsModal()">Update interests</button>` : ''}
      <button class="ghost" onclick="openPasswordModal()">Change password</button>
    `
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

// The home page: own profile plus the top matches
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

function openEditProfileModal() {
  const me = state.user;

  openModal(`
    <h3>Edit profile</h3>

    ${textField('Display name', 'editName', 'text', me.name)}
    ${selectField('Gender', 'editGender', ['Male', 'Female', 'Non-binary'], me.gender)}
    ${selectField('School', 'editSchool', SCHOOLS, me.school)}

    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="saveProfileChanges()">Save changes</button>
    </div>
  `);
}

// Opens another user's profile (from a match row). Offers a Report button.
function openProfileModal(userId) {
  const user = availableMatches.find((u) => Number(u.id) === Number(userId))
    || users.find((u) => Number(u.id) === Number(userId));

  if (!user) {
    toast('Unable to find this profile.');
    return;
  }

  openModal(`
    ${renderProfileCard(user, false)}
    <div class="acts" style="padding:0 18px 18px">
      <button class="ghost" onclick="closeModal()">Close</button>
    </div>
  `, 'wide');
}

// ---------- Password ----------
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
    const result = await apiRequest('/password', 'PUT', { currentPassword, newPassword });

    closeModal();
    toast(result.message || 'Password changed successfully.');
  } catch (error) {
    console.error('Failed to change password:', error);
    toast(error.message || 'Unable to change password.');
  }
}

// ---------- Interests (the data that drives matching) ----------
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

// Saves interests, then clears the generated matches so they must be regenerated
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
    goal: valueOf('goal'),
  };

  try {
    const result = await apiRequest('/interests', 'PUT', interestsData);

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

// ---------- Matches: loading ----------
// Loads eligible matches. With no year, the result also fills the unfiltered list.
async function loadMatches(year = null) {
  if (!state.user || state.user.access === 'Admin') return;

  try {
    const endpoint = year ? `/matches?year=${encodeURIComponent(year)}` : '/matches';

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

// ---------- Matches: generating and display ----------
// Step 1: ask which reporting year to use (years come from interest update dates)
function generateMatches() {
  if (!allAvailableMatches.length) {
    toast('No eligible profiles are available yet.');
    return;
  }

  const years = [
    ...new Set(allAvailableMatches.map((user) => user.updatedDate?.slice(0, 4)).filter(Boolean)),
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
      <button class="cta" onclick="confirmGenerateMatches()">Generate report</button>
    </div>
  `);
}

// Step 2: fetch the matches for that year and store them, ranked, in state.matches
async function confirmGenerateMatches() {
  const selectedYear = valueOf('matchUpdatedYear');

  if (!selectedYear) {
    toast('Please select a reporting year.');
    return;
  }

  try {
    const result = await apiRequest(`/matches?year=${encodeURIComponent(selectedYear)}`);

    replaceArray(availableMatches, result.matches || []);

    state.matchUpdatedYear = selectedYear;
    state.matchYearFilter = '';

    state.matches = availableMatches.map((other) => ({ ...other, score: other.compatibilityScore }));

    closeModal();

    toast('Compatibility report generated.');
    render();
  } catch (error) {
    console.error('Failed to generate compatibility report:', error);
    toast(error.message || 'Unable to generate compatibility report.');
  }
}

// One clickable row in a match list. `rank` is the position in the full list.
function renderMatchRow(match, animationIndex, rank) {
  const score = Number(match.compatibilityScore ?? match.score ?? 0);

  return `
    <div class="item" style="--i:${animationIndex}" onclick="openProfileModal(${match.id})">
      <div class="rk">${rank}</div>
      ${avatar(match)}
      <div class="grow">
        <b>${escapeHtml(match.name)}</b>
        <span class="mut">${metaLine(match)}</span>
        <div class="bar" style="--w:${score}%"><i></i></div>
      </div>
      <b>${score.toFixed(2)}%</b>
    </div>`;
}

// The Matches page. Basic accounts only see the top few matches.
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
  const years = [...new Set(state.matches.map((m) => m.updatedDate?.slice(0, 4)).filter(Boolean))].sort((a, b) => b - a);

  const yearOptions = years
    .map((y) => `<option ${String(y) === String(state.matchYearFilter) ? 'selected' : ''}>${y}</option>`)
    .join('');

  // Basic accounts only see the top few. Rank always uses the full list.
  const filteredMatches = state.matches.filter((m) => !state.matchYearFilter || m.updatedDate?.startsWith(state.matchYearFilter));

  const limit = me.isPremium ? filteredMatches.length : BASIC_MATCH_LIMIT;
  const visible = filteredMatches.slice(0, limit);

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


// ============================================================================
// 8. TICKETS, FINANCES, PREMIUM
// ============================================================================

// ---------- Tickets: loading ----------
async function loadTickets() {
  if (!state.user || state.user.access === 'Admin') {
    return;
  }

  try {
    const result = await apiRequest('/tickets');

    replaceArray(tickets, result.tickets || []);

    if (state.page === 'tickets') {
      render();
    }
  } catch (error) {
    console.error('Failed to load tickets:', error);
    toast(error.message || 'Unable to load tickets.');
  }
}

// ---------- Tickets: reporting a profile ----------
// Report form opened from a profile card
function openReportModal(userId) {
  const user = availableMatches.find((u) => Number(u.id) === Number(userId))
    || users.find((u) => Number(u.id) === Number(userId));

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
      <button class="cta" onclick="submitReport(${Number(userId)})">Report user</button>
    </div>
  `);
}

// Validates the report form and files the ticket. Used by both report forms.
async function submitReport(reportedId) {
  const reason = valueOf('reportDetails').trim();
  const category = valueOf('reportCategory');

  if (!state.user) {
    toast('Please log in first.');
    return;
  }

  if (
    !Number.isInteger(Number(reportedId))
    || Number(reportedId) === Number(state.user.id)
    || !reason
    || !REPORT_CATEGORIES.includes(category)
  ) {
    toast('Select another profile, a valid category, and provide details.');
    return;
  }

  try {
    const result = await apiRequest('/tickets', 'POST', { reportedId: Number(reportedId), category, reason });

    closeModal();

    await loadTickets();

    toast(result.message || 'Ticket filed successfully.');
  } catch (error) {
    console.error('Failed to file ticket:', error);
    toast(error.message || 'Unable to file ticket.');
  }
}

// ---------- Tickets: page ----------
function renderTickets() {
  const mine = tickets.filter((t) => Number(t.reporterId) === Number(state.user.id));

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

// "File ticket" button: pick any eligible profile from a dropdown
async function openFileTicketModal() {
  if (!state.user || state.user.access === 'Admin') {
    toast('You cannot file a ticket using this account.');
    return;
  }

  // Load the latest eligible profiles before displaying the form.
  await loadMatches();

  const others = allAvailableMatches.filter((user) => Number(user.id) !== Number(state.user.id));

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
      <textarea id="reportDetails" rows="4" placeholder="Describe the issue"></textarea>
    </label>

    <div class="acts">
      <button class="ghost" onclick="closeModal()">Cancel</button>
      <button class="cta" onclick="submitTicketFromForm()">File ticket</button>
    </div>
  `);
}

// Reads the "id · name" dropdown value and hands the id to submitReport
function submitTicketFromForm() {
  const selected = valueOf('ticketTarget');
  const reportedId = Number.parseInt(selected, 10);

  if (!Number.isInteger(reportedId)) {
    toast('Please select a profile.');
    return;
  }

  submitReport(reportedId);
}

// ---------- Finances ----------
async function loadFinances() {
  if (!state.user || state.user.access === 'Admin') return;

  try {
    const result = await apiRequest('/finances');
    replaceArray(payments, (result.finances || []).map(normalizePayment));

    if (state.page === 'finances') render();
  } catch (error) {
    console.error('Failed to load finances:', error);
    toast(error.message || 'Unable to load payment records.');
  }
}

function renderFinances() {
  const mine = payments.filter((p) => Number(p.userId) === Number(state.user.id));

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

// ---------- Premium ----------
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
      </ul>
      <b>Secured payment</b>
      <div class="pay">${methodButtons}</div>
      <button class="cta" onclick="buyPremium()">Pay ₱${PREMIUM_PRICE} with ${state.payMethod}</button>
    </div>`;
}

// Buys Premium. The local account only upgrades after the backend confirms.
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
    const result = await apiRequest('/premium/purchase', 'POST', { paymentMethod: state.payMethod });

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


// ============================================================================
// 9. ADMIN DASHBOARD
// ============================================================================

// ---------- Loading ----------
// Loads all four admin tables at once, then redraws
async function loadAdminData() {
  try {
    if (state.user?.access !== 'Admin') {
      throw new Error('Unauthorized access');
    }

    const [profileResult, interestResult, paymentResult, ticketResult] = await Promise.all([
      apiRequest('/admin/profiles'),
      apiRequest('/admin/interests'),
      apiRequest('/admin/finances'),
      apiRequest('/admin/tickets'),
    ]);

    replaceArray(users, profileResult.profiles || []);
    replaceArray(interests, interestResult.interests || []);
    replaceArray(payments, (paymentResult.finances || []).map(normalizePayment));
    replaceArray(tickets, ticketResult.tickets || []);

    render();
  } catch (error) {
    console.error('Admin data loading failed:', error);
    toast(error.message || 'Unable to load admin records.');
  }
}

// ---------- Table definitions ----------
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

// Value shown in a table cell (uses the column's format function if it has one)
function cellValue(row, column) {
  const value = column.format ? column.format(row) : row[column.key];

  if (column.key === 'isPremium') {
    return value ? 'Premium' : 'Basic';
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  return value ?? '—';
}

// ---------- Dashboard page ----------
function renderAdmin() {
  const tableTabs = Object.keys(ADMIN_TABLES).map((key) => [key, ADMIN_TABLES[key].title]);

  const tabButtons = tableTabs.map(([key, title]) => `
    <button class="${state.adminTab === key ? 'on' : ''}" onclick="state.adminTab = '${key}'; render()">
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

// One filterable table with View / Edit / Delete buttons on each row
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
    const values = [...new Set(table.data.map((row) => cellValue(row, column)))].filter((value) => value !== '—');

    const options = values.map((value) => `
      <option value="${escapeHtml(value)}" ${String(activeFilters[key]) === String(value) ? 'selected' : ''}>
        ${escapeHtml(value)}
      </option>
    `).join('');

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

// ---------- View ----------
// Shows every field of one record
function viewRecord(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table?.data.find((r) => Number(r.id) === Number(id));

  if (!record) {
    toast('Record not found.');
    return;
  }

  const lines = Object.entries(record).map(([key, value]) => `
    <b>${escapeHtml(key)}</b>
    <span>${escapeHtml(value ?? '—')}</span>
  `).join('');

  openModal(`
    <h3>Record #${id}</h3>
    <div class="kv">${lines}</div>
    <div class="acts">
      <button class="ghost" onclick="closeModal()">Close</button>
    </div>
  `);
}

// ---------- Update ----------
// Dropdown choices for a field in the Update form (null = plain text box)
function editOptionsFor(tabName, key) {
  if (key === 'action') return null;

  if (key === 'status' && tabName === 'finances') {
    return ['Paid', 'Pending', 'Failed', 'Refunded'];
  }

  if (key === 'status' && tabName === 'tickets') {
    return ['Open', 'Pending', 'Resolved'];
  }

  if (key === 'isPremium') {
    return ['Premium', 'Basic'];
  }

  return FIELD_OPTIONS[key] || null;
}

// Update form, built from the table's `editable` list
function openEditModal(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table.data.find((r) => Number(r.id) === Number(id));

  if (!record) {
    toast('Record not found.');
    return;
  }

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

// Reads the Update form for the active table and sends it to the backend
async function saveEdit(tabName, id) {
  const table = ADMIN_TABLES[tabName];
  const record = table?.data.find((row) => Number(row.id) === Number(id));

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
      isPremium: valueOf('edit_isPremium') === 'Premium',
    };
  }

  if (tabName === 'interests') {
    data = {
      orientation: valueOf('edit_orientation'),
      prefSchool: valueOf('edit_prefSchool'),
      sport: valueOf('edit_sport'),
      hobby: valueOf('edit_hobby'),
      family: valueOf('edit_family'),
      goal: valueOf('edit_goal'),
    };
  }

  if (tabName === 'finances') {
    const amount = Number(valueOf('edit_amount'));

    if (!Number.isFinite(amount) || amount < 0) {
      toast('Enter a valid payment amount.');
      return;
    }

    data = { amount, status: valueOf('edit_status'), method: valueOf('edit_method') };
  }

  if (tabName === 'tickets') {
    const reason = valueOf('edit_reason').trim();

    if (!reason) {
      toast('Ticket reason cannot be empty.');
      return;
    }

    data = { status: valueOf('edit_status'), action: valueOf('edit_action').trim(), reason };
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

// ---------- Delete ----------
// Asks first, then removes the record on the backend and reloads the tables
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


// ============================================================================
// 10. REPORTS (admin only)
// ============================================================================

// ---------- Reports page ----------
// Nothing is shown until "Generate Report" is confirmed for the active tab
function renderReports() {
  const reportTabs = [
    ['monthly', 'Monthly Premium Subscriptions'],
    ['incidents', 'Profile Incidents'],
  ];

  const tabButtons = reportTabs.map(([key, title]) => `
    <button class="${state.reportTab === key ? 'on' : ''}" onclick="state.reportTab = '${key}'; render()">
      ${title}
    </button>
  `).join('');

  const hasGenerated = state.reportGenerated[state.reportTab];

  const content = hasGenerated
    ? (state.reportTab === 'monthly' ? renderMonthlyReport() : renderIncidentsReport())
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

// ---------- Report filters ----------
// Step 1: ask for the filters of the active report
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
        ${selectField('Year', 'selectedYear', ['All', ...new Set(tickets.map((t) => t.resolvedDate?.slice(0, 4)).filter(Boolean))], state.incidentFilter.year || 'All')}
        ${selectField('Month', 'selectedMonth', ['All', ...Array.from({ length: 12 }, (_, i) => i + 1)], state.incidentFilter.month || 'All')}
        ${selectField('Day', 'selectedDay', ['All', ...Array.from({ length: 31 }, (_, i) => i + 1)], state.incidentFilter.day || 'All')}
      </div>

      <div class="acts">
        <button class="ghost" onclick="closeModal()">Cancel</button>
        <button class="cta" onclick="confirmGenerateReport()">Apply Filters</button>
      </div>
    `);
  }
}

// Step 2: save the chosen filters and mark the report as generated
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
      day: valueOf('selectedDay') === 'All' ? '' : valueOf('selectedDay'),
    };
  }

  state.reportGenerated[state.reportTab] = true;

  closeModal();
  render();
}

// ---------- Report: monthly premium subscriptions ----------
// Paid premium payments whose date falls in the chosen month, with a total
function renderMonthlyReport() {
  const paid = payments.filter((payment) => {
    const date = String(payment.date || '').slice(0, 10);

    return payment.purpose === 'Premium' && payment.status === 'Paid' && date.startsWith(state.reportMonth);
  });

  const total = paid.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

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
      <input type="month" value="${escapeHtml(state.reportMonth)}" onchange="state.reportMonth = this.value; render()">
      <span class="mut" style="align-self:center">Paid premium subscriptions</span>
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

// ---------- Report: profile incidents ----------
// Resolved tickets against one user, filtered by day/month/year, ordered by category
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


// ============================================================================
// 11. START
// ============================================================================

// Restores an existing login (cookie session) before the first render,
// loading admin data or user data depending on the role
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
        await loadInterests();
        await Promise.all([loadInterests(), loadMatches(), loadTickets(), loadFinances()]);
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
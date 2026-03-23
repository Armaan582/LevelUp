/* ================================================
   LIFEFORGE - APP.JS
   Core Application Logic
   ================================================ */

'use strict';

// ================================================
// CONSTANTS & CONFIG
// ================================================

const XP_PER_DIFFICULTY = {
  easy: 20,
  medium: 50,
  hard: 100,
  legendary: 200
};

const SKILL_FOR_DIFFICULTY = {
  easy: 'focus',
  medium: 'intelligence',
  hard: 'discipline',
  legendary: 'strength'
};

const LEVEL_THRESHOLDS = [
  0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200,
  4000, 5000, 6200, 7600, 9200, 11000, 13000, 15500, 18500, 22000
];

const MOTIVATIONAL_QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Discipline is the bridge between goals and accomplishment.", author: "Jim Rohn" },
  { text: "Success is not final; failure is not fatal. It is the courage to continue that counts.", author: "Winston Churchill" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "Hard work beats talent when talent doesn't work hard.", author: "Tim Notke" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never come from comfort zones.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" }
];

const CHARACTER_TITLES = [
  "Novice Adventurer", "Apprentice", "Initiate", "Seeker", "Explorer",
  "Warrior", "Champion", "Hero", "Master", "Grandmaster",
  "Legend", "Mythic", "Titan", "Immortal", "Ascendant",
  "Transcendent", "Sovereign", "Divine", "Cosmic", "LIFEFORGER"
];

// ================================================
// STATE MANAGEMENT
// ================================================

let state = {
  onboarded: false,
  name: '',
  avatar: 'male',
  level: 1,
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  dailyXP: 0,
  tasks: [],
  skills: {
    intelligence: { xp: 0, level: 1 },
    strength: { xp: 0, level: 1 },
    discipline: { xp: 0, level: 1 },
    focus: { xp: 0, level: 1 }
  },
  quoteIndex: 0
};

// ================================================
// STORAGE
// ================================================

function saveState() {
  try {
    localStorage.setItem('lifeforge_state', JSON.stringify(state));
  } catch (e) {
    console.warn('Storage error:', e);
  }
}

function loadState() {
  try {
    const saved = localStorage.getItem('lifeforge_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      state = { ...state, ...parsed };
      return true;
    }
  } catch (e) {
    console.warn('Load error:', e);
  }
  return false;
}

// ================================================
// LEVEL SYSTEM
// ================================================

function getLevel(xp) {
  let level = 1;
  for (let i = 1; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return Math.min(level, 20);
}

function getXPForLevel(level) {
  return LEVEL_THRESHOLDS[Math.min(level - 1, LEVEL_THRESHOLDS.length - 1)] || 0;
}

function getNextLevelXP(level) {
  return LEVEL_THRESHOLDS[Math.min(level, LEVEL_THRESHOLDS.length - 1)] || LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
}

function getXPProgress(xp, level) {
  const currentLevelXP = getXPForLevel(level);
  const nextLevelXP = getNextLevelXP(level);
  const progress = xp - currentLevelXP;
  const needed = nextLevelXP - currentLevelXP;
  return { progress, needed, percentage: Math.min((progress / needed) * 100, 100) };
}

function getSkillLevel(xp) {
  const levels = [0, 50, 150, 300, 500, 800, 1200, 1700, 2300, 3000];
  let level = 1;
  for (let i = 1; i < levels.length; i++) {
    if (xp >= levels[i]) level = i + 1;
    else break;
  }
  return Math.min(level, 10);
}

function getSkillProgress(xp) {
  const levels = [0, 50, 150, 300, 500, 800, 1200, 1700, 2300, 3000];
  const lvl = getSkillLevel(xp);
  const current = levels[Math.min(lvl - 1, levels.length - 1)] || 0;
  const next = levels[Math.min(lvl, levels.length - 1)] || 3000;
  const pct = Math.min(((xp - current) / (next - current)) * 100, 100);
  return { level: lvl, current: xp - current, needed: next - current, pct };
}

// ================================================
// STREAK SYSTEM
// ================================================

function checkAndUpdateStreak() {
  const today = new Date().toDateString();
  const last = state.lastActiveDate;

  if (!last) {
    state.lastActiveDate = today;
    state.streak = 1;
    return;
  }

  if (last === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  if (last === yesterday.toDateString()) {
    state.streak += 1;
  } else {
    state.streak = 1;
  }

  state.lastActiveDate = today;
  state.dailyXP = 0;
  saveState();
}

// ================================================
// SCREEN MANAGEMENT
// ================================================

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const screen = document.getElementById(id);
  if (screen) {
    screen.classList.add('active');
    screen.scrollTop = 0;
  }
}

function showPanel(id) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));

  const panel = document.getElementById(id + '-panel');
  if (panel) panel.classList.add('active');

  const tab = document.querySelector(`[data-panel="${id}"]`);
  if (tab) tab.classList.add('active');

  if (id === 'dashboard') renderDashboard();
  if (id === 'quests') renderQuests();
  if (id === 'skills') renderSkills();
  if (id === 'how') renderQuote();
  if (id === 'settings') renderSettings();
}

// ================================================
// ONBOARDING
// ================================================

function initOnboarding() {
  const form = document.getElementById('onboarding-form');
  if (!form) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const nameInput = document.getElementById('char-name');
    const name = nameInput ? nameInput.value.trim() : '';

    if (!name) {
      if (nameInput) {
        nameInput.style.borderColor = '#ef4444';
        nameInput.style.boxShadow = '0 0 0 3px rgba(239, 68, 68, 0.2)';
        setTimeout(() => {
          nameInput.style.borderColor = '';
          nameInput.style.boxShadow = '';
        }, 2000);
      }
      return;
    }

    const avatarInput = document.querySelector('input[name="avatar"]:checked');
    const avatar = avatarInput ? avatarInput.value : 'male';

    state.name = name;
    state.avatar = avatar;
    state.onboarded = true;
    state.streak = 1;
    state.lastActiveDate = new Date().toDateString();

    saveState();

    const btn = form.querySelector('.btn-primary');
    if (btn) {
      btn.innerHTML = '✨ Forging your legend...';
      btn.disabled = true;
    }

    setTimeout(() => {
      showScreen('main-screen');
      showPanel('dashboard');
    }, 800);
  });
}

// ================================================
// RENDER FUNCTIONS
// ================================================

function renderDashboard() {
  const avatarEmoji = state.avatar === 'female' ? '👩‍💻' : '👨‍💻';
  const level = getLevel(state.xp);
  state.level = level;
  const { progress, needed, percentage } = getXPProgress(state.xp, level);
  const title = CHARACTER_TITLES[Math.min(level - 1, CHARACTER_TITLES.length - 1)];

  // Avatar
  const heroAvatar = document.getElementById('hero-avatar');
  if (heroAvatar) heroAvatar.textContent = avatarEmoji;

  // Name
  const heroName = document.getElementById('hero-name');
  if (heroName) heroName.textContent = state.name;

  // Class/Title
  const heroClass = document.getElementById('hero-class');
  if (heroClass) heroClass.textContent = title;

  // Level badge
  const levelBadge = document.getElementById('level-badge');
  if (levelBadge) levelBadge.textContent = `LVL ${level}`;

  // XP bar
  const xpFill = document.getElementById('xp-bar-fill');
  if (xpFill) {
    requestAnimationFrame(() => {
      xpFill.style.width = percentage + '%';
    });
  }

  // XP text
  const xpVal = document.getElementById('xp-value');
  if (xpVal) xpVal.textContent = `${progress} / ${needed} XP`;

  // Stats - Intelligence
  const intel = state.skills.intelligence;
  const intelLvl = getSkillLevel(intel.xp);
  setEl('stat-intel', intelLvl);
  setBarWidth('stat-bar-intel', (intelLvl / 10) * 100);

  // Strength
  const str = state.skills.strength;
  const strLvl = getSkillLevel(str.xp);
  setEl('stat-str', strLvl);
  setBarWidth('stat-bar-str', (strLvl / 10) * 100);

  // Discipline
  const disc = state.skills.discipline;
  const discLvl = getSkillLevel(disc.xp);
  setEl('stat-disc', discLvl);
  setBarWidth('stat-bar-disc', (discLvl / 10) * 100);

  // Focus
  const foc = state.skills.focus;
  const focLvl = getSkillLevel(foc.xp);
  setEl('stat-foc', focLvl);
  setBarWidth('stat-bar-foc', (focLvl / 10) * 100);

  // Daily stats
  setEl('daily-streak', '🔥 ' + state.streak);
  setEl('daily-xp-today', state.dailyXP + ' XP');
  const completedToday = state.tasks.filter(t => t.completed).length;
  setEl('daily-quests', completedToday + ' Done');

  // Quote
  renderQuote();
}

function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function setBarWidth(id, pct) {
  const el = document.getElementById(id);
  if (el) {
    requestAnimationFrame(() => {
      el.style.width = Math.min(pct, 100) + '%';
    });
  }
}

function renderQuote() {
  const q = MOTIVATIONAL_QUOTES[state.quoteIndex % MOTIVATIONAL_QUOTES.length];
  const qText = document.getElementById('quote-text');
  const qAuthor = document.getElementById('quote-author');
  if (qText) qText.textContent = q.text;
  if (qAuthor) qAuthor.textContent = '— ' + q.author;
}

function renderQuests() {
  const container = document.getElementById('quest-list-container');
  if (!container) return;

  if (state.tasks.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚔️</div>
        <div class="empty-title">No Quests Yet</div>
        <div class="empty-sub">Create your first quest above to start earning XP and leveling up!</div>
      </div>`;
    return;
  }

  const sorted = [...state.tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return b.id - a.id;
  });

  container.innerHTML = sorted.map(task => `
    <div class="quest-card ${task.difficulty} ${task.completed ? 'completed' : ''}" data-id="${task.id}">
      <div class="quest-check" onclick="toggleTask(${task.id})" title="Complete Quest">
        ${task.completed ? '✓' : ''}
      </div>
      <div class="quest-info">
        <div class="quest-title">${escapeHTML(task.title)}</div>
        <div class="quest-meta">
          <span class="quest-tag ${task.difficulty}">${task.difficulty}</span>
          <span class="quest-xp">+${XP_PER_DIFFICULTY[task.difficulty]} XP</span>
        </div>
      </div>
      <button class="quest-delete" onclick="deleteTask(${task.id})" title="Delete Quest">✕</button>
    </div>
  `).join('');

  // Sidebar stats
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.completed).length;
  const totalXP = state.tasks.filter(t => t.completed).reduce((sum, t) => sum + XP_PER_DIFFICULTY[t.difficulty], 0);
  const legendaryCount = state.tasks.filter(t => t.difficulty === 'legendary').length;

  setEl('qs-total', total);
  setEl('qs-done', done);
  setEl('qs-xp', totalXP + ' XP');
  setEl('qs-legendary', legendaryCount);
}

function renderSkills() {
  const skillNames = ['intelligence', 'strength', 'discipline', 'focus'];

  skillNames.forEach(name => {
    const skill = state.skills[name];
    const prog = getSkillProgress(skill.xp);

    const levelEl = document.getElementById('skill-level-' + name);
    const barEl = document.getElementById('skill-bar-' + name);
    const pctEl = document.getElementById('skill-pct-' + name);
    const xpEl = document.getElementById('skill-xp-' + name);

    if (levelEl) levelEl.textContent = 'Lv.' + prog.level;
    if (barEl) {
      requestAnimationFrame(() => {
        barEl.style.width = prog.pct + '%';
      });
    }
    if (pctEl) pctEl.textContent = Math.round(prog.pct) + '%';
    if (xpEl) xpEl.textContent = `${prog.current} / ${prog.needed} XP`;
  });
}

function renderSettings() {
  const nameInput = document.getElementById('settings-name');
  if (nameInput) nameInput.value = state.name;

  const avatarInputs = document.querySelectorAll('input[name="settings-avatar"]');
  avatarInputs.forEach(inp => {
    inp.checked = inp.value === state.avatar;
  });
}

// ================================================
// TASK MANAGEMENT
// ================================================

function addTask(title, difficulty) {
  if (!title.trim()) return;

  const task = {
    id: Date.now(),
    title: title.trim(),
    difficulty: difficulty || 'easy',
    completed: false,
    createdAt: Date.now()
  };

  state.tasks.push(task);
  saveState();
  renderQuests();
}

function toggleTask(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task || task.completed) return;

  const oldLevel = getLevel(state.xp);
  const xpGain = XP_PER_DIFFICULTY[task.difficulty];
  const skillKey = SKILL_FOR_DIFFICULTY[task.difficulty];

  task.completed = true;
  state.xp += xpGain;
  state.dailyXP += xpGain;
  state.skills[skillKey].xp += Math.round(xpGain * 0.5);

  checkAndUpdateStreak();

  const newLevel = getLevel(state.xp);
  state.level = newLevel;

  saveState();

  showXPPopup(xpGain);

  if (newLevel > oldLevel) {
    setTimeout(() => showLevelUp(newLevel), 1000);
  }

  renderQuests();

  setTimeout(() => {
    if (document.getElementById('dashboard-panel').classList.contains('active')) {
      renderDashboard();
    }
  }, 300);
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  saveState();
  renderQuests();
}

// ================================================
// ANIMATIONS
// ================================================

function showXPPopup(amount) {
  const popup = document.getElementById('xp-popup');
  if (!popup) return;

  const amountEl = popup.querySelector('.xp-popup-amount');
  if (amountEl) amountEl.textContent = '+' + amount + ' XP';

  popup.classList.remove('show');
  void popup.offsetWidth; // reflow
  popup.classList.add('show');

  setTimeout(() => popup.classList.remove('show'), 2000);
}

function showLevelUp(level) {
  const overlay = document.getElementById('levelup-overlay');
  if (!overlay) return;

  const levelEl = overlay.querySelector('.levelup-level');
  if (levelEl) levelEl.textContent = 'LEVEL ' + level;

  const titleEl = overlay.querySelector('.levelup-char-title');
  if (titleEl) titleEl.textContent = CHARACTER_TITLES[Math.min(level - 1, CHARACTER_TITLES.length - 1)];

  overlay.classList.add('show');

  // Auto dismiss after 3 seconds
  setTimeout(() => dismissLevelUp(), 3500);
}

function dismissLevelUp() {
  const overlay = document.getElementById('levelup-overlay');
  if (overlay) overlay.classList.remove('show');
  renderDashboard();
}

// ================================================
// RESET
// ================================================

function showResetModal() {
  const modal = document.getElementById('reset-modal');
  if (modal) modal.classList.add('show');
}

function hideResetModal() {
  const modal = document.getElementById('reset-modal');
  if (modal) modal.classList.remove('show');
}

function confirmReset() {
  localStorage.removeItem('lifeforge_state');

  state = {
    onboarded: false,
    name: '',
    avatar: 'male',
    level: 1,
    xp: 0,
    streak: 0,
    lastActiveDate: null,
    dailyXP: 0,
    tasks: [],
    skills: {
      intelligence: { xp: 0, level: 1 },
      strength: { xp: 0, level: 1 },
      discipline: { xp: 0, level: 1 },
      focus: { xp: 0, level: 1 }
    },
    quoteIndex: 0
  };

  hideResetModal();
  showScreen('onboarding-screen');
}

// ================================================
// SETTINGS SAVE
// ================================================

function saveSettings() {
  const nameInput = document.getElementById('settings-name');
  const avatarInput = document.querySelector('input[name="settings-avatar"]:checked');

  if (nameInput && nameInput.value.trim()) {
    state.name = nameInput.value.trim();
  }

  if (avatarInput) {
    state.avatar = avatarInput.value;
  }

  saveState();

  // Visual feedback
  const btn = document.getElementById('save-settings-btn');
  if (btn) {
    const orig = btn.innerHTML;
    btn.innerHTML = '✓ Saved!';
    btn.style.background = 'linear-gradient(135deg, #10b981, #06b6d4)';
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.style.background = '';
    }, 2000);
  }

  renderDashboard();
}

// ================================================
// UTILS
// ================================================

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function cycleQuote() {
  state.quoteIndex = (state.quoteIndex + 1) % MOTIVATIONAL_QUOTES.length;
  saveState();
  renderQuote();

  const card = document.getElementById('quote-card');
  if (card) {
    card.style.opacity = '0';
    card.style.transform = 'translateY(8px)';
    setTimeout(() => {
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    }, 150);
  }
}

// ================================================
// EVENT LISTENERS
// ================================================

function initEventListeners() {
  // Quest form
  const questForm = document.getElementById('quest-form');
  if (questForm) {
    questForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const titleInput = document.getElementById('quest-title');
      const diffSelect = document.getElementById('quest-difficulty');
      const title = titleInput ? titleInput.value.trim() : '';
      const difficulty = diffSelect ? diffSelect.value : 'easy';

      if (!title) {
        if (titleInput) {
          titleInput.style.borderColor = '#ef4444';
          setTimeout(() => titleInput.style.borderColor = '', 2000);
        }
        return;
      }

      addTask(title, difficulty);

      if (titleInput) titleInput.value = '';
      if (diffSelect) diffSelect.value = 'easy';
    });
  }

  // Nav tabs
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', function () {
      const panel = this.dataset.panel;
      if (panel) showPanel(panel);
    });
  });

  // Level up dismiss
  const levelupOverlay = document.getElementById('levelup-overlay');
  if (levelupOverlay) {
    levelupOverlay.addEventListener('click', dismissLevelUp);
  }

  // Reset
  const resetBtn = document.getElementById('reset-btn');
  if (resetBtn) resetBtn.addEventListener('click', showResetModal);

  const resetCancel = document.getElementById('reset-cancel');
  if (resetCancel) resetCancel.addEventListener('click', hideResetModal);

  const resetConfirm = document.getElementById('reset-confirm');
  if (resetConfirm) resetConfirm.addEventListener('click', confirmReset);

  // Save settings
  const saveSettingsBtn = document.getElementById('save-settings-btn');
  if (saveSettingsBtn) saveSettingsBtn.addEventListener('click', saveSettings);

  // Quote cycle
  const quoteCard = document.getElementById('quote-card');
  if (quoteCard) {
    quoteCard.style.cursor = 'pointer';
    quoteCard.addEventListener('click', cycleQuote);
    quoteCard.title = 'Click for new quote';
  }
}

// ================================================
// INIT
// ================================================

function init() {
  const loaded = loadState();
  checkAndUpdateStreak();

  if (loaded && state.onboarded) {
    showScreen('main-screen');
    showPanel('dashboard');
  } else {
    showScreen('onboarding-screen');
    initOnboarding();
  }

  initEventListeners();

  // Staggered stat card reveal
  setTimeout(() => {
    document.querySelectorAll('.stat-card, .daily-card').forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(20px)';
      card.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      setTimeout(() => {
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, i * 80);
    });
  }, 200);
}

// Boot
document.addEventListener('DOMContentLoaded', init);

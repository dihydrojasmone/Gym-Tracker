/* ========================================
   IRON LOG — App Logic
   ======================================== */

(function () {
  'use strict';

  // ---- Storage Keys ----
  const PROGRAM_KEY = 'ironlog_program';
  const LOGS_KEY = 'ironlog_logs';

  // ---- Day Names ----
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // ---- State ----
  let program = loadProgram();
  let logs = loadLogs();
  let currentView = 'session';
  let sessionDay = getTodayIndex();
  let programDay = 0;
  let historyDay = getTodayIndex();
  let historyWeekOffset = 0;

  // ---- Init ----
  init();

  function init() {
    bindNav();
    bindSessionView();
    bindProgramView();
    bindHistoryView();
    switchView('session');
  }

  // ---- Helpers ----

  function loadProgram() {
    try {
      return JSON.parse(localStorage.getItem(PROGRAM_KEY)) || {};
    } catch { return {}; }
  }

  function saveProgram() {
    localStorage.setItem(PROGRAM_KEY, JSON.stringify(program));
  }

  function loadLogs() {
    try {
      return JSON.parse(localStorage.getItem(LOGS_KEY)) || {};
    } catch { return {}; }
  }

  function saveLogs() {
    localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  }

  function getTodayIndex() {
    const d = new Date().getDay();
    return d === 0 ? 6 : d - 1; // Monday=0 ... Sunday=6
  }

  function getWeekKey(offset) {
    const now = new Date();
    const day = now.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset + offset * 7);
    return formatDate(monday);
  }

  function formatDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  }

  function getWeekRange(offset) {
    const now = new Date();
    const day = now.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset + offset * 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return `${formatShort(monday)} - ${formatShort(sunday)}`;
  }

  function formatShort(d) {
    const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    return `${d.getDate()} ${months[d.getMonth()]}`;
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    el.classList.add('show');
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.classList.add('hidden'), 300);
    }, 1800);
  }

  function getPreviousBest(dayIndex, exerciseName) {
    // Search backwards through weeks for the most recent log
    for (let w = -1; w >= -52; w--) {
      const weekKey = getWeekKey(w);
      const logKey = `${weekKey}_${dayIndex}`;
      const entry = logs[logKey];
      if (entry) {
        const ex = entry.exercises.find(e => e.name.toLowerCase() === exerciseName.toLowerCase());
        if (ex) return ex.sets;
      }
    }
    // Also check current week if there's already a log for today (from earlier)
    const weekKey = getWeekKey(0);
    const logKey = `${weekKey}_${dayIndex}`;
    const entry = logs[logKey];
    if (entry) {
      const ex = entry.exercises.find(e => e.name.toLowerCase() === exerciseName.toLowerCase());
      if (ex) return ex.sets;
    }
    return null;
  }

  // ---- Navigation ----

  function bindNav() {
    document.querySelectorAll('#main-nav .nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
  }

  function switchView(view) {
    currentView = view;
    document.querySelectorAll('#main-nav .nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${view}`).classList.add('active');

    if (view === 'session') renderSession();
    if (view === 'program') renderProgram();
    if (view === 'history') renderHistory();
  }

  // ---- SESSION VIEW ----

  function bindSessionView() {
    document.querySelectorAll('#view-session .day-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        sessionDay = parseInt(btn.dataset.day);
        renderSession();
      });
    });

    document.getElementById('save-session').addEventListener('click', saveSession);
  }

  function renderSession() {
    // Update day buttons
    document.querySelectorAll('#view-session .day-btn').forEach(btn => {
      const d = parseInt(btn.dataset.day);
      btn.classList.toggle('active', d === sessionDay);
      // Mark days that have a program
      btn.classList.toggle('has-data', !!program[d] && program[d].exercises.length > 0 && d !== sessionDay);
    });

    const dayProg = program[sessionDay];
    const label = document.getElementById('session-label');
    const container = document.getElementById('session-exercises');
    const saveBtn = document.getElementById('save-session');
    const emptyEl = document.getElementById('session-empty');

    container.innerHTML = '';

    if (!dayProg || !dayProg.exercises || dayProg.exercises.length === 0) {
      label.textContent = '';
      saveBtn.classList.add('hidden');
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    saveBtn.classList.remove('hidden');
    label.textContent = dayProg.label || DAYS[sessionDay];

    // Check for existing log today
    const weekKey = getWeekKey(0);
    const logKey = `${weekKey}_${sessionDay}`;
    const existingLog = logs[logKey];

    dayProg.exercises.forEach((ex, exIdx) => {
      const card = document.createElement('div');
      card.className = 'exercise-card';

      const prevBest = getPreviousBest(sessionDay, ex.name);
      let prevHtml = '';
      if (prevBest) {
        const bestStr = prevBest.map((s, i) => `S${i + 1}: ${s.weight}kg x ${s.reps}`).join('  /  ');
        prevHtml = `<div class="previous-best">PREV BEST: <span>${bestStr}</span></div>`;
      }

      let setsHtml = '';
      for (let s = 0; s < ex.sets; s++) {
        let wVal = '';
        let rVal = '';
        if (existingLog) {
          const logged = existingLog.exercises.find(e => e.name.toLowerCase() === ex.name.toLowerCase());
          if (logged && logged.sets[s]) {
            wVal = logged.sets[s].weight || '';
            rVal = logged.sets[s].reps || '';
          }
        }
        setsHtml += `
          <div class="set-row">
            <span class="set-label">S${s + 1}</span>
            <input type="number" data-ex="${exIdx}" data-set="${s}" data-field="weight"
                   placeholder="0" value="${wVal}" min="0" step="0.5" />
            <span class="unit">KG</span>
            <span class="x-sep">x</span>
            <input type="number" data-ex="${exIdx}" data-set="${s}" data-field="reps"
                   placeholder="0" value="${rVal}" min="0" />
            <span class="unit">REPS</span>
          </div>`;
      }

      card.innerHTML = `
        <div class="exercise-name">${ex.name}</div>
        ${prevHtml}
        <div class="sets-grid">${setsHtml}</div>
      `;
      container.appendChild(card);
    });
  }

  function saveSession() {
    const dayProg = program[sessionDay];
    if (!dayProg) return;

    const weekKey = getWeekKey(0);
    const logKey = `${weekKey}_${sessionDay}`;

    const exerciseLogs = dayProg.exercises.map((ex, exIdx) => {
      const sets = [];
      for (let s = 0; s < ex.sets; s++) {
        const wInput = document.querySelector(`input[data-ex="${exIdx}"][data-set="${s}"][data-field="weight"]`);
        const rInput = document.querySelector(`input[data-ex="${exIdx}"][data-set="${s}"][data-field="reps"]`);
        sets.push({
          weight: parseFloat(wInput.value) || 0,
          reps: parseInt(rInput.value) || 0
        });
      }
      return { name: ex.name, sets };
    });

    logs[logKey] = {
      label: dayProg.label || DAYS[sessionDay],
      exercises: exerciseLogs,
      timestamp: new Date().toISOString()
    };

    saveLogs();
    toast('SESSION LOGGED');
  }

  // ---- PROGRAM VIEW ----

  function bindProgramView() {
    document.querySelectorAll('#view-program .day-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        programDay = parseInt(btn.dataset.day);
        renderProgram();
      });
    });

    document.getElementById('add-exercise-btn').addEventListener('click', addExercise);
    document.getElementById('save-program').addEventListener('click', () => {
      saveProgramDay();
      toast('PROGRAM SAVED');
    });

    // Allow enter key on exercise name input
    document.getElementById('new-exercise-name').addEventListener('keydown', e => {
      if (e.key === 'Enter') addExercise();
    });
  }

  function renderProgram() {
    document.querySelectorAll('#view-program .day-btn').forEach(btn => {
      const d = parseInt(btn.dataset.day);
      btn.classList.toggle('active', d === programDay);
      btn.classList.toggle('has-data', !!program[d] && program[d].exercises.length > 0 && d !== programDay);
    });

    const dayProg = program[programDay] || { label: '', exercises: [] };
    document.getElementById('day-label-input').value = dayProg.label || '';

    const container = document.getElementById('program-exercises');
    container.innerHTML = '';

    dayProg.exercises.forEach((ex, idx) => {
      const item = document.createElement('div');
      item.className = 'program-exercise-item';
      item.innerHTML = `
        <div class="ex-info">
          <span class="ex-name">${ex.name}</span>
          <span class="ex-sets">${ex.sets} SETS</span>
        </div>
        <button class="delete-btn" data-idx="${idx}">DEL</button>
      `;
      item.querySelector('.delete-btn').addEventListener('click', () => {
        dayProg.exercises.splice(idx, 1);
        program[programDay] = dayProg;
        saveProgram();
        renderProgram();
      });
      container.appendChild(item);
    });
  }

  function addExercise() {
    const nameInput = document.getElementById('new-exercise-name');
    const setsInput = document.getElementById('new-exercise-sets');
    const name = nameInput.value.trim();
    const sets = parseInt(setsInput.value) || 3;

    if (!name) return;

    if (!program[programDay]) {
      program[programDay] = { label: '', exercises: [] };
    }

    // Save current label
    program[programDay].label = document.getElementById('day-label-input').value.trim();
    program[programDay].exercises.push({ name, sets });
    saveProgram();
    nameInput.value = '';
    setsInput.value = '3';
    nameInput.focus();
    renderProgram();
  }

  function saveProgramDay() {
    if (!program[programDay]) {
      program[programDay] = { label: '', exercises: [] };
    }
    program[programDay].label = document.getElementById('day-label-input').value.trim();
    saveProgram();
  }

  // ---- HISTORY VIEW ----

  function bindHistoryView() {
    document.querySelectorAll('#view-history .day-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        historyDay = parseInt(btn.dataset.day);
        renderHistory();
      });
    });

    document.getElementById('history-prev').addEventListener('click', () => {
      historyWeekOffset--;
      renderHistory();
    });

    document.getElementById('history-next').addEventListener('click', () => {
      if (historyWeekOffset < 0) {
        historyWeekOffset++;
        renderHistory();
      }
    });
  }

  function renderHistory() {
    document.getElementById('history-week-label').textContent = getWeekRange(historyWeekOffset);

    document.querySelectorAll('#view-history .day-btn').forEach(btn => {
      const d = parseInt(btn.dataset.day);
      btn.classList.toggle('active', d === historyDay);

      // Check if this day has logs
      const wk = getWeekKey(historyWeekOffset);
      const lk = `${wk}_${d}`;
      btn.classList.toggle('has-data', !!logs[lk] && d !== historyDay);
    });

    const weekKey = getWeekKey(historyWeekOffset);
    const logKey = `${weekKey}_${historyDay}`;
    const entry = logs[logKey];

    const container = document.getElementById('history-log');
    const emptyEl = document.getElementById('history-empty');
    container.innerHTML = '';

    if (!entry || !entry.exercises || entry.exercises.length === 0) {
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');

    entry.exercises.forEach(ex => {
      const card = document.createElement('div');
      card.className = 'history-card';

      const setsHtml = ex.sets.map((s, i) => `
        <div class="history-set">
          <span class="set-num">S${i + 1}</span>
          <span class="weight-val">${s.weight}kg</span> x ${s.reps}
        </div>
      `).join('');

      card.innerHTML = `
        <div class="exercise-name">${ex.name}</div>
        <div class="history-sets">${setsHtml}</div>
      `;
      container.appendChild(card);
    });
  }

})();

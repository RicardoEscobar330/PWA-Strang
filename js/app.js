const STORAGE_KEY = 'ruta_strang_state_v1';

const VIEW_TITLES = {
  inicio: 'Inicio',
  ruta: 'Ruta',
  practica: 'Práctica',
  laboratorio: 'Laboratorio',
  glosario: 'Glosario'
};

let content = { modules: [], exercises: [], glossary: [] };
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.completed)) {
      return {
        completed: [...new Set(saved.completed.filter((id) => typeof id === 'string'))],
        lastExerciseId: typeof saved.lastExerciseId === 'string' ? saved.lastExerciseId : 'm1-comb'
      };
    }
  } catch (_) {}
  return { completed: [], lastExerciseId: 'm1-comb' };
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
}

function switchView(view) {
  document.querySelectorAll('.view-panel').forEach((el) => {
    el.classList.toggle('d-none', el.id !== `view-${view}`);
  });
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
  document.getElementById('view-title').textContent = VIEW_TITLES[view] || 'Inicio';
  if (view === 'inicio') renderHome();
  if (view === 'laboratorio') drawVectors();
}

function isModuleUnlocked(moduleId) {
  if (moduleId === 1) return true;
  const prev = content.exercises.filter((e) => e.moduleId === moduleId - 1);
  return prev.every((e) => state.completed.includes(e.id));
}

function renderHome() {
  const total = content.exercises.length || 1;
  const validIds = new Set(content.exercises.map((e) => e.id));
  state.completed = state.completed.filter((id) => validIds.has(id));
  const done = state.completed.length;
  const pct = Math.round((done / total) * 100);
  document.getElementById('progress-label').textContent = `${pct}%`;
  const bar = document.getElementById('progress-bar');
  bar.style.width = `${pct}%`;

  const current = content.exercises.find((e) => e.id === state.lastExerciseId) || content.exercises[0];
  if (current) {
    document.getElementById('resume-meta').textContent =
      `Siguiente: Módulo ${current.moduleId} · ${current.title} (${done}/${total} completados)`;
  }

  const wrap = document.getElementById('home-module-summary');
  wrap.innerHTML = content.modules.map((m) => {
    const list = content.exercises.filter((e) => e.moduleId === m.id);
    const mDone = list.filter((e) => state.completed.includes(e.id)).length;
    return `
      <div class="col-6 col-md-3">
        <div class="card border-0 shadow-sm h-100">
          <div class="card-body p-2 px-3">
            <div class="small fw-bold text-primary">M${m.id}</div>
            <div class="small text-secondary">${mDone}/${list.length} retos</div>
          </div>
        </div>
      </div>`;
  }).join('');
}

function renderRoadmap() {
  const container = document.getElementById('roadmap-list');
  container.innerHTML = content.modules.map((m) => {
    const unlocked = isModuleUnlocked(m.id);
    const cards = content.exercises
      .filter((e) => e.moduleId === m.id)
      .map((e) => {
        const done = state.completed.includes(e.id);
        return `
          <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center" data-open-ex="${e.id}" ${unlocked ? '' : 'disabled'}>
            <span>
              <span class="badge text-bg-light border text-dark me-1">${e.tag}</span>
              ${e.title}
            </span>
            <span class="small ${done ? 'text-success fw-bold' : 'text-secondary'}">${done ? 'Hecho' : 'Abrir'}</span>
          </button>`;
      }).join('');
    return `
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <h3 class="h6 fw-bold mb-0">${m.title}</h3>
            <span class="badge ${unlocked ? 'text-bg-success' : 'text-bg-secondary'}">
              ${unlocked ? 'Activo' : 'Modo lectura'}
            </span>
          </div>
          <p class="small text-secondary mb-2">${m.summary}</p>
          <div class="list-group list-group-flush">${cards}</div>
        </div>
      </div>`;
  }).join('');

  container.querySelectorAll('[data-open-ex]').forEach((btn) => {
    btn.addEventListener('click', () => openExercise(btn.dataset.openEx));
  });
}

function openExercise(id) {
  const ex = content.exercises.find((e) => e.id === id) || content.exercises[0];
  if (!ex) return;
  state.lastExerciseId = ex.id;
  saveState();

  document.getElementById('ex-module-badge').textContent = `Módulo ${ex.moduleId}`;
  document.getElementById('ex-type-badge').textContent = ex.tag;
  document.getElementById('ex-title').textContent = ex.title;
  document.getElementById('ex-prompt').textContent = ex.prompt;
  document.getElementById('ex-data').textContent = ex.data;
  document.getElementById('ex-matrix-label').textContent = ex.matrixLabel;
  document.getElementById('ex-dims').textContent = `${ex.rows} × ${ex.cols}`;

  const grid = document.getElementById('matrix-grid');
  grid.style.gridTemplateColumns = `repeat(${ex.cols}, auto)`;
  grid.innerHTML = '';
  for (let r = 0; r < ex.rows; r++) {
    for (let c = 0; c < ex.cols; c++) {
      const input = document.createElement('input');
      input.type = 'number';
      input.step = 'any';
      input.className = 'form-control matrix-cell';
      input.dataset.r = String(r);
      input.dataset.c = String(c);
      input.setAttribute('aria-label', `Fila ${r + 1}, columna ${c + 1}`);
      grid.appendChild(input);
    }
  }

  document.getElementById('ex-feedback').className = 'alert d-none py-2 px-3 small';
  document.getElementById('hint-box').className = 'alert alert-info d-none py-2 px-3 small mb-0';
  const nextButton = document.getElementById('btn-next-ex');
  nextButton.classList.add('d-none');
  delete nextButton.dataset.nextEx;
  switchView('practica');
}

function getNextExercise(exercise) {
  const index = content.exercises.findIndex((item) => item.id === exercise.id);
  return index >= 0 ? content.exercises[index + 1] || null : null;
}

function checkCurrentExercise() {
  const ex = content.exercises.find((e) => e.id === state.lastExerciseId);
  if (!ex) return;

  const nextButton = document.getElementById('btn-next-ex');
  nextButton.classList.add('d-none');
  delete nextButton.dataset.nextEx;
  const cells = [...document.querySelectorAll('#matrix-grid .matrix-cell')];
  const expectedShapeIsValid = Array.isArray(ex.expected)
    && ex.expected.length === ex.rows
    && ex.expected.every((row) => Array.isArray(row) && row.length === ex.cols);
  const fb = document.getElementById('ex-feedback');
  if (!expectedShapeIsValid || !cells.length || cells.length !== ex.rows * ex.cols
      || !Number.isFinite(ex.tolerance) || ex.tolerance < 0) {
    fb.className = 'alert alert-danger py-2 px-3 small';
    fb.textContent = 'No hay una práctica cargada correctamente. Vuelve a abrir el ejercicio desde la Ruta.';
    return;
  }

  let allRight = true;
  cells.forEach((cell) => {
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const rawValue = cell.value.trim();
    const val = rawValue === '' ? NaN : Number(rawValue);
    const expected = ex.expected[r][c];
    const ok = rawValue !== '' && Number.isFinite(val) && Number.isFinite(expected)
      && Math.abs(val - expected) <= ex.tolerance;
    cell.classList.toggle('is-valid', ok);
    cell.classList.toggle('is-invalid', !ok);
    if (!ok) allRight = false;
  });

  if (allRight) {
    if (!state.completed.includes(ex.id)) {
      state.completed.push(ex.id);
      saveState();
    }
    fb.className = 'alert alert-success py-2 px-3 small';
    fb.textContent = 'Correcto. Matriz validada y progreso guardado en el dispositivo.';
    const nextExercise = getNextExercise(ex);
    if (nextExercise) {
      nextButton.dataset.nextEx = nextExercise.id;
      nextButton.textContent = nextExercise.moduleId === ex.moduleId
        ? `Siguiente reto: ${nextExercise.title}`
        : `Comenzar módulo ${nextExercise.moduleId}: ${nextExercise.title}`;
      nextButton.classList.remove('d-none');
    } else {
      fb.textContent = 'Correcto. Completaste todos los retos de la ruta.';
    }
    renderHome();
    renderRoadmap();
  } else {
    const wasCompleted = state.completed.includes(ex.id);
    state.completed = state.completed.filter((id) => id !== ex.id);
    if (wasCompleted) {
      saveState();
      renderHome();
      renderRoadmap();
    }
    fb.className = 'alert alert-danger py-2 px-3 small';
    const emptyCount = [...document.querySelectorAll('#matrix-grid .matrix-cell')].filter((cell) => cell.value.trim() === '').length;
    fb.textContent = emptyCount
      ? `Completa las ${emptyCount} celdas vacías. Revisa también las entradas marcadas o abre una pista.`
      : 'Hay entradas fuera de tolerancia. Revisa las celdas marcadas o abre una pista.';
  }
}

function renderGlossary(filter = '') {
  const q = filter.trim().toLowerCase();
  const list = document.getElementById('glossary-list');
  const items = content.glossary.filter((g) =>
    `${g.symbol} ${g.term} ${g.meaning}`.toLowerCase().includes(q)
  );
  list.innerHTML = items.map((g) => `
    <div class="card border-0 shadow-sm">
      <div class="card-body py-2 px-3 d-flex justify-content-between align-items-center gap-2">
        <div>
          <span class="fw-bold text-primary me-1">${g.symbol}</span>
          <strong class="small">${g.term}</strong>
          <span class="badge text-bg-light border text-dark ms-1">${g.dims}</span>
          <p class="small text-secondary mb-0">${g.meaning}</p>
        </div>
        <button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" data-gloss-ex="${g.exerciseId}">
          Practicar
        </button>
      </div>
    </div>`).join('');

  list.querySelectorAll('[data-gloss-ex]').forEach((btn) => {
    btn.addEventListener('click', () => openExercise(btn.dataset.glossEx));
  });
}

function drawVectors() {
  const canvas = document.getElementById('vec-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const x1 = parseFloat(document.getElementById('slider-x1').value);
  const x2 = parseFloat(document.getElementById('slider-x2').value);
  document.getElementById('val-x1').textContent = x1.toFixed(1);
  document.getElementById('val-x2').textContent = x2.toFixed(1);

  const u = { x: 2 * x1, y: x1 };
  const v = { x: -x2, y: 2 * x2 };
  const result = { x: u.x + v.x, y: u.y + v.y };
  const target = { x: 3, y: 4 };
  const reached = Math.hypot(result.x - target.x, result.y - target.y) < 0.01;
  document.getElementById('vec-readout').textContent =
    `x₁v₁ = (${u.x.toFixed(1)}, ${u.y.toFixed(1)})  ·  x₂v₂ = (${v.x.toFixed(1)}, ${v.y.toFixed(1)})  ·  Suma = (${result.x.toFixed(1)}, ${result.y.toFixed(1)})${reached ? ' — ¡objetivo alcanzado!' : `  ·  Objetivo = (3, 4)`}`;

  const width = canvas.clientWidth || 320;
  const height = canvas.clientHeight || width * 2 / 3;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const bounds = { minX: -9, maxX: 9, minY: -7, maxY: 10 };
  const pad = { left: 38, right: 18, top: 20, bottom: 27 };
  const scale = Math.min(
    (width - pad.left - pad.right) / (bounds.maxX - bounds.minX),
    (height - pad.top - pad.bottom) / (bounds.maxY - bounds.minY)
  );
  const plotWidth = (bounds.maxX - bounds.minX) * scale;
  const plotHeight = (bounds.maxY - bounds.minY) * scale;
  const left = pad.left + (width - pad.left - pad.right - plotWidth) / 2;
  const top = pad.top + (height - pad.top - pad.bottom - plotHeight) / 2;
  const toX = (x) => left + (x - bounds.minX) * scale;
  const toY = (y) => top + (bounds.maxY - y) * scale;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#fbfdff';
  ctx.fillRect(0, 0, width, height);

  ctx.lineWidth = 1;
  ctx.strokeStyle = '#e8edf3';
  for (let x = -8; x <= 8; x += 2) {
    ctx.beginPath(); ctx.moveTo(toX(x), toY(bounds.minY)); ctx.lineTo(toX(x), toY(bounds.maxY)); ctx.stroke();
  }
  for (let y = -6; y <= 10; y += 2) {
    ctx.beginPath(); ctx.moveTo(toX(bounds.minX), toY(y)); ctx.lineTo(toX(bounds.maxX), toY(y)); ctx.stroke();
  }

  ctx.strokeStyle = '#64748b';
  ctx.fillStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.beginPath(); ctx.moveTo(toX(bounds.minX), toY(0)); ctx.lineTo(toX(bounds.maxX), toY(0)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(toX(0), toY(bounds.minY)); ctx.lineTo(toX(0), toY(bounds.maxY)); ctx.stroke();
  for (let x = -8; x <= 8; x += 2) {
    if (x === 0) continue;
    ctx.fillText(String(x), toX(x), toY(0) + 4);
  }
  for (let y = -6; y <= 10; y += 2) {
    if (y === 0) continue;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(y), toX(0) - 6, toY(y));
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('x', toX(bounds.maxX) - 8, toY(0) + 5);
  ctx.fillText('y', toX(0) + 6, toY(bounds.maxY) + 2);

  const drawArrow = (from, to, color, lineWidth, dash = []) => {
    const start = { x: toX(from.x), y: toY(from.y) };
    const end = { x: toX(to.x), y: toY(to.y) };
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const head = 8;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath(); ctx.fill(); ctx.restore();
  };

  const origin = { x: 0, y: 0 };
  drawArrow(origin, v, '#0f9d8a', 2, [5, 4]);
  drawArrow(origin, u, '#2563eb', 3);
  drawArrow(u, result, '#0f9d8a', 3);
  drawArrow(origin, result, '#1d3557', 3.5);

  const targetX = toX(target.x); const targetY = toY(target.y);
  ctx.beginPath(); ctx.arc(targetX, targetY, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#dc3545'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#b42332'; ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  ctx.fillText('Objetivo (3, 4)', targetX + 9, targetY - 5);

  const resultX = toX(result.x); const resultY = toY(result.y);
  ctx.beginPath(); ctx.arc(resultX, resultY, reached ? 6 : 4, 0, Math.PI * 2);
  ctx.fillStyle = reached ? '#198754' : '#1d3557'; ctx.fill();
  ctx.fillStyle = reached ? '#146c43' : '#1d3557';
  ctx.textAlign = result.x > 6 ? 'right' : 'left'; ctx.textBaseline = 'top';
  ctx.fillText(`(${result.x.toFixed(1)}, ${result.y.toFixed(1)})`, resultX + (result.x > 6 ? -8 : 8), resultY + 7);
}

function updateFactorDims() {
  const inputM = document.getElementById('dim-m');
  const inputN = document.getElementById('dim-n');
  const m = Number(inputM.value);
  const n = Number(inputN.value);
  const output = document.getElementById('factor-output');
  const validM = inputM.value.trim() !== '' && Number.isInteger(m) && m >= 1 && m <= 50;
  const validN = inputN.value.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= 50;
  inputM.classList.toggle('is-invalid', !validM);
  inputN.classList.toggle('is-invalid', !validN);
  if (!validM || !validN) {
    output.textContent = 'Ingresa filas y columnas enteras entre 1 y 50.';
    return;
  }
  const k = Math.min(m, n);
  output.innerHTML = `
    <div><strong>QR reducida:</strong> Q (${m}×${k}) · R (${k}×${n})</div>
    <div><strong>SVD completa:</strong> U (${m}×${m}) · Σ (${m}×${n}) · Vᵀ (${n}×${n})</div>`;
}

function updateOnlineBadge() {
  const badge = document.getElementById('offline-badge');
  if (!badge) return;
  const online = navigator.onLine;
  badge.textContent = online ? 'En línea' : 'Sin conexión';
  badge.className = `badge rounded-pill ${online ? 'text-bg-success' : 'text-bg-warning'}`;
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const res = await fetch('./data/content.json');
  content = await res.json();
  const validIds = new Set(content.exercises.map((e) => e.id));
  state.completed = state.completed.filter((id) => validIds.has(id));
  if (!validIds.has(state.lastExerciseId)) state.lastExerciseId = content.exercises[0]?.id || '';

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view === 'practica' && !document.querySelector('#matrix-grid .matrix-cell')) {
        openExercise(state.lastExerciseId || content.exercises[0]?.id);
        return;
      }
      switchView(btn.dataset.view);
    });
  });
  document.getElementById('btn-continue').addEventListener('click', () => {
    openExercise(state.lastExerciseId || content.exercises[0].id);
  });
  document.getElementById('btn-check').addEventListener('click', checkCurrentExercise);
  document.getElementById('btn-next-ex').addEventListener('click', (event) => {
    const nextId = event.currentTarget.dataset.nextEx;
    if (nextId) openExercise(nextId);
  });
  document.getElementById('btn-clear').addEventListener('click', () => {
    document.querySelectorAll('#matrix-grid .matrix-cell').forEach((c) => {
      c.value = '';
      c.classList.remove('is-valid', 'is-invalid');
    });
    const feedback = document.getElementById('ex-feedback');
    feedback.className = 'alert d-none py-2 px-3 small';
    document.getElementById('btn-next-ex').classList.add('d-none');
  });
  document.querySelectorAll('.hint-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ex = content.exercises.find((e) => e.id === state.lastExerciseId);
      const box = document.getElementById('hint-box');
      if (!ex) return;
      box.textContent = ex.hints[Number(btn.dataset.hint)] || '';
      box.classList.remove('d-none');
    });
  });

  document.getElementById('matrix-grid').addEventListener('input', (event) => {
    if (!event.target.matches('.matrix-cell')) return;
    event.target.classList.remove('is-valid', 'is-invalid');
    const feedback = document.getElementById('ex-feedback');
    feedback.className = 'alert d-none py-2 px-3 small';
    document.getElementById('btn-next-ex').classList.add('d-none');
    delete document.getElementById('btn-next-ex').dataset.nextEx;
  });

  document.getElementById('slider-x1').addEventListener('input', drawVectors);
  document.getElementById('slider-x2').addEventListener('input', drawVectors);
  document.getElementById('dim-m').addEventListener('input', updateFactorDims);
  document.getElementById('dim-n').addEventListener('input', updateFactorDims);
  document.getElementById('glossary-search').addEventListener('input', (e) => renderGlossary(e.target.value));

  window.addEventListener('online', updateOnlineBadge);
  window.addEventListener('offline', updateOnlineBadge);
  window.addEventListener('resize', () => {
    if (!document.getElementById('view-laboratorio').classList.contains('d-none')) drawVectors();
  });

  renderHome();
  renderRoadmap();
  renderGlossary();
  updateFactorDims();
  updateOnlineBadge();

}

init();

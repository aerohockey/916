import {
  STORY_WIDTH,
  STORY_HEIGHT,
  createInitialState,
} from './config.js';
import {
  loadImageFile,
  revokeImage,
} from './image.js';
import {
  ensureFontsReady,
  renderStory,
} from './render.js';
import { attachCanvasGestures } from './gestures.js';
import { exportStoryPng } from './export.js';

const INITIAL_DEFAULTS = createInitialState();
const state = createInitialState();

const canvas = document.getElementById('story-canvas');
const ctx = canvas.getContext('2d');

const statusReadout = document.getElementById('status-readout');
const btnPhoto = document.getElementById('btn-photo');
const btnGrid = document.getElementById('btn-grid');
const btnReset = document.getElementById('btn-reset');
const fileInput = document.getElementById('file-input');

const textInput = document.getElementById('input-text');

const presetButtons = Array.from(document.querySelectorAll('[data-preset]'));
const scaleButtons = Array.from(document.querySelectorAll('[data-scale]'));
const colorButtons = Array.from(document.querySelectorAll('[data-color]'));

const btnExportStory = document.getElementById('btn-export-story');
const btnExportText = document.getElementById('btn-export-text');

let renderRaf = 0;
let isExporting = false;
let statusTimer = 0;

function setStatus(label, tone = 'idle', transientMs = 0) {
  window.clearTimeout(statusTimer);
  statusReadout.textContent = label;
  statusReadout.dataset.state = tone;

  if (transientMs > 0) {
    statusTimer = window.setTimeout(() => {
      syncStatusBase();
    }, transientMs);
  }
}

function syncStatusBase() {
  if (isExporting) {
    setStatus('EXPORTING', 'busy');
    return;
  }
  if (state.image) {
    setStatus('READY', 'ready');
  } else {
    setStatus('NO PHOTO', 'idle');
  }
}

function scheduleRender() {
  if (renderRaf) return;
  renderRaf = window.requestAnimationFrame(() => {
    renderRaf = 0;
    renderStory(ctx, state, { mode: 'preview' });
  });
}

function isAppPristine() {
  return (
    !state.image &&
    state.text === INITIAL_DEFAULTS.text &&
    state.preset === INITIAL_DEFAULTS.preset &&
    state.scale === INITIAL_DEFAULTS.scale &&
    state.color === INITIAL_DEFAULTS.color &&
    state.showGrid === INITIAL_DEFAULTS.showGrid
  );
}

function syncButtons() {
  btnGrid.setAttribute('aria-pressed', String(state.showGrid));

  for (const btn of presetButtons) {
    btn.setAttribute('aria-pressed', String(btn.dataset.preset === state.preset));
  }
  for (const btn of scaleButtons) {
    btn.setAttribute('aria-pressed', String(btn.dataset.scale === state.scale));
  }
  for (const btn of colorButtons) {
    btn.setAttribute('aria-pressed', String(btn.dataset.color === state.color));
  }

  const hasText = Boolean(state.text.trim());
  btnReset.disabled = isExporting || isAppPristine();
  btnExportStory.disabled = isExporting || !state.image;
  btnExportText.disabled = isExporting || !hasText;
}

function syncAllControls() {
  syncButtons();
  syncStatusBase();
}

function resizeCanvasBackingStore(rect) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const targetW = Math.max(270, Math.min(STORY_WIDTH, Math.round(rect.width * dpr)));
  const targetH = Math.max(480, Math.min(STORY_HEIGHT, Math.round(rect.height * dpr)));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  scheduleRender();
}

const resizeObserver = new ResizeObserver((entries) => {
  for (const entry of entries) {
    if (entry.target === canvas) {
      resizeCanvasBackingStore(entry.contentRect);
    }
  }
});
resizeObserver.observe(canvas);

async function handleFileSelection(file) {
  if (!file) return;
  setStatus('LOADING', 'busy');
  try {
    const loaded = await loadImageFile(file);
    revokeImage(state.image);
    state.image = loaded;
    state.zoom = 1;
    state.offsetX = 0;
    state.offsetY = 0;
    syncAllControls();
    scheduleRender();
  } catch (err) {
    console.error('Failed to load photo:', err);
    setStatus('ERROR', 'idle', 2400);
  }
}

btnPhoto.addEventListener('click', () => {
  fileInput.click();
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = '';
  handleFileSelection(file);
});

btnGrid.addEventListener('click', () => {
  state.showGrid = !state.showGrid;
  syncButtons();
  scheduleRender();
});

textInput.addEventListener('input', () => {
  state.text = textInput.value;
  syncButtons();
  scheduleRender();
});

for (const btn of presetButtons) {
  btn.addEventListener('click', () => {
    state.preset = btn.dataset.preset;
    syncButtons();
    scheduleRender();
  });
}

for (const btn of scaleButtons) {
  btn.addEventListener('click', () => {
    state.scale = btn.dataset.scale;
    syncButtons();
    scheduleRender();
  });
}

for (const btn of colorButtons) {
  btn.addEventListener('click', () => {
    state.color = btn.dataset.color;
    syncButtons();
    scheduleRender();
  });
}

function resetTransform() {
  if (!state.image) return;
  state.zoom = 1;
  state.offsetX = 0;
  state.offsetY = 0;
  scheduleRender();
}

function resetAll() {
  if (isExporting) return;
  revokeImage(state.image);
  Object.assign(state, createInitialState());
  textInput.value = '';
  fileInput.value = '';
  syncAllControls();
  scheduleRender();
}

btnReset.addEventListener('click', resetAll);

attachCanvasGestures(canvas, {
  getState: () => state,
  onTransformChange: ({ zoom, offsetX, offsetY }) => {
    state.zoom = zoom;
    state.offsetX = offsetX;
    state.offsetY = offsetY;
    scheduleRender();
  },
  onReset: resetTransform,
  onEmptyTap: () => {
    fileInput.click();
  },
});

async function runExport(mode) {
  if (isExporting) return;
  isExporting = true;
  syncButtons();
  setStatus('EXPORTING', 'busy');

  try {
    const result = await exportStoryPng(state, mode);
    if (result.status === 'shared') {
      setStatus('SHARED', 'ok', 2200);
    } else if (result.status === 'cancelled') {
      setStatus('CANCELLED', 'idle', 1800);
    } else {
      setStatus('SAVED', 'ok', 2200);
    }
  } catch (err) {
    console.error('Export failed:', err);
    setStatus('ERROR', 'idle', 2400);
  } finally {
    isExporting = false;
    syncButtons();
  }
}

btnExportStory.addEventListener('click', () => runExport('story'));
btnExportText.addEventListener('click', () => runExport('text'));

window.addEventListener('beforeunload', () => {
  revokeImage(state.image);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

syncAllControls();
resizeCanvasBackingStore(canvas.getBoundingClientRect());
ensureFontsReady().then(() => {
  scheduleRender();
});

if (document.fonts && typeof document.fonts.addEventListener === 'function') {
  document.fonts.addEventListener('loadingdone', () => {
    scheduleRender();
  });
}

import { STORY_WIDTH, STORY_HEIGHT } from './config.js';
import { ensureFontsReady, renderStory } from './render.js';

function pad2(num) {
  return String(num).padStart(2, '0');
}

function formatFilename(mode) {
  const prefix = mode === 'text' ? 'text' : 'story';
  const now = new Date();
  const datePart = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const timePart = `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  return `${prefix}-916-${datePart}-${timePart}.png`;
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to encode PNG blob.'));
      }
    }, 'image/png');
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function renderToOffscreenCanvas(state, mode = 'story') {
  await ensureFontsReady();
  const canvas = document.createElement('canvas');
  canvas.width = STORY_WIDTH;
  canvas.height = STORY_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  renderStory(ctx, state, { mode });
  return canvas;
}

export async function exportStoryPng(state, mode = 'story') {
  const exportMode = mode === 'text' ? 'text' : 'story';
  const filename = formatFilename(exportMode);
  const canvas = await renderToOffscreenCanvas(state, exportMode);
  const blob = await canvasToPngBlob(canvas);
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: filename });
      return { status: 'shared', filename };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { status: 'cancelled', filename };
      }
      // Fall back to anchor download on non-abort share errors.
    }
  }

  triggerDownload(blob, filename);
  return { status: 'downloaded', filename };
}

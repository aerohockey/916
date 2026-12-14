import {
  STORY_WIDTH,
  STORY_HEIGHT,
  MIN_ZOOM,
  MAX_ZOOM,
} from './config.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export async function loadImageFile(file) {
  if (!file) {
    throw new Error('No image file provided.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }

  const objectUrl = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = objectUrl;

  try {
    if (typeof img.decode === 'function') {
      await img.decode();
    } else {
      await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image file.'));
      });
    }

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height) {
      throw new Error('Selected image has invalid dimensions.');
    }

    return {
      source: img,
      width,
      height,
      objectUrl,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    if (err instanceof Error && err.message) {
      throw new Error(`Unable to decode image: ${err.message}`);
    }
    throw new Error('Unable to decode selected image.');
  }
}

export function revokeImage(imageObj) {
  if (imageObj && typeof imageObj.objectUrl === 'string' && imageObj.objectUrl) {
    URL.revokeObjectURL(imageObj.objectUrl);
  }
}

export function computeCoverRect(imgW, imgH, zoom, offsetX, offsetY) {
  const safeZoom = clamp(Number.isFinite(zoom) ? zoom : MIN_ZOOM, MIN_ZOOM, MAX_ZOOM);
  const safeW = imgW > 0 ? imgW : STORY_WIDTH;
  const safeH = imgH > 0 ? imgH : STORY_HEIGHT;

  const baseScale = Math.max(STORY_WIDTH / safeW, STORY_HEIGHT / safeH);
  const drawW = safeW * baseScale * safeZoom;
  const drawH = safeH * baseScale * safeZoom;

  const maxOffsetX = Math.max(0, (drawW - STORY_WIDTH) / 2);
  const maxOffsetY = Math.max(0, (drawH - STORY_HEIGHT) / 2);

  const clampedOffsetX = clamp(
    Number.isFinite(offsetX) ? offsetX : 0,
    -maxOffsetX,
    maxOffsetX
  );
  const clampedOffsetY = clamp(
    Number.isFinite(offsetY) ? offsetY : 0,
    -maxOffsetY,
    maxOffsetY
  );

  const dx = (STORY_WIDTH - drawW) / 2 + clampedOffsetX;
  const dy = (STORY_HEIGHT - drawH) / 2 + clampedOffsetY;

  return {
    dx,
    dy,
    drawW,
    drawH,
    maxOffsetX,
    maxOffsetY,
    offsetX: clampedOffsetX,
    offsetY: clampedOffsetY,
    zoom: safeZoom,
  };
}

export function clampTransform(imageObj, zoom, offsetX, offsetY) {
  if (!imageObj || !imageObj.width || !imageObj.height) {
    return {
      zoom: clamp(Number.isFinite(zoom) ? zoom : MIN_ZOOM, MIN_ZOOM, MAX_ZOOM),
      offsetX: 0,
      offsetY: 0,
    };
  }

  const rect = computeCoverRect(
    imageObj.width,
    imageObj.height,
    zoom,
    offsetX,
    offsetY
  );

  return {
    zoom: rect.zoom,
    offsetX: rect.offsetX,
    offsetY: rect.offsetY,
  };
}

export function zoomAroundPoint(
  imageObj,
  currentZoom,
  currentOffsetX,
  currentOffsetY,
  nextZoom,
  focalX,
  focalY
) {
  const safeCurrentZoom = clamp(
    Number.isFinite(currentZoom) && currentZoom > 0 ? currentZoom : MIN_ZOOM,
    MIN_ZOOM,
    MAX_ZOOM
  );
  const clampedNextZoom = clamp(
    Number.isFinite(nextZoom) ? nextZoom : MIN_ZOOM,
    MIN_ZOOM,
    MAX_ZOOM
  );

  const r = clampedNextZoom / safeCurrentZoom;
  const nx = (focalX - STORY_WIDTH / 2) * (1 - r) + (currentOffsetX || 0) * r;
  const ny = (focalY - STORY_HEIGHT / 2) * (1 - r) + (currentOffsetY || 0) * r;

  return clampTransform(imageObj, clampedNextZoom, nx, ny);
}

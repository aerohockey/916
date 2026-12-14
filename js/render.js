import {
  STORY_WIDTH,
  STORY_HEIGHT,
  MARGIN_X,
  MAX_TEXT_WIDTH,
  TEXT_RIGHT_X,
  SAFE_TOP,
  SAFE_BOTTOM,
  TOP_ANCHOR_Y,
  BOTTOM_ANCHOR_Y,
  OPTICAL_CENTER_Y,
  DEFAULT_FONT_FAMILY,
  COLORS,
  SCALES,
} from './config.js';
import { computeCoverRect } from './image.js';

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

let cachedMeasureCtx = null;

function getMeasureContext() {
  if (cachedMeasureCtx) return cachedMeasureCtx;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  cachedMeasureCtx = canvas.getContext('2d');
  return cachedMeasureCtx;
}

function splitGraphemes(text) {
  if (!text) return [];
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

function buildFontString(weight, size, fontFamily) {
  return `${weight} ${size}px ${fontFamily}`;
}

function supportsCanvasLetterSpacing(ctx) {
  return Boolean(ctx && typeof ctx.letterSpacing === 'string');
}

function setCanvasLetterSpacing(ctx, tracking) {
  if (!supportsCanvasLetterSpacing(ctx)) return;
  ctx.letterSpacing = tracking ? `${tracking}px` : '0px';
}

function measureGraphemesWidth(ctx, graphemes, tracking) {
  if (!ctx || graphemes.length === 0) return 0;
  if (supportsCanvasLetterSpacing(ctx)) {
    return ctx.measureText(graphemes.join('')).width;
  }
  let width = 0;
  for (let i = 0; i < graphemes.length; i += 1) {
    width += ctx.measureText(graphemes[i]).width;
  }
  if (graphemes.length > 1) {
    width += tracking * (graphemes.length - 1);
  }
  return width;
}

function measureTrackedText(ctx, text, tracking) {
  const graphemes = splitGraphemes(text);
  const width = supportsCanvasLetterSpacing(ctx)
    ? ctx.measureText(text).width
    : measureGraphemesWidth(ctx, graphemes, tracking);
  return {
    text,
    graphemes,
    width,
  };
}

function wrapParagraph(ctx, paragraph, maxWidth, tracking) {
  if (paragraph === '') {
    return [{ text: '', graphemes: [], width: 0 }];
  }

  const normalized = paragraph.replace(/\t/g, ' ');
  const words = normalized.split(' ');
  const wrapped = [];

  let currentText = '';
  let currentGraphemes = [];
  let currentWidth = 0;

  const flushCurrent = () => {
    if (currentGraphemes.length > 0) {
      wrapped.push({
        text: currentText,
        graphemes: currentGraphemes,
        width: currentWidth,
      });
      currentText = '';
      currentGraphemes = [];
      currentWidth = 0;
    }
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidateText = currentText ? `${currentText} ${word}` : word;
    const candidate = measureTrackedText(ctx, candidateText, tracking);

    if (candidate.width <= maxWidth) {
      currentText = candidate.text;
      currentGraphemes = candidate.graphemes;
      currentWidth = candidate.width;
      continue;
    }

    const wordMetrics = measureTrackedText(ctx, word, tracking);
    if (wordMetrics.width <= maxWidth) {
      flushCurrent();
      currentText = wordMetrics.text;
      currentGraphemes = wordMetrics.graphemes;
      currentWidth = wordMetrics.width;
      continue;
    }

    // Overlong unbroken word: break across lines by grapheme.
    flushCurrent();
    let chunkGraphemes = [];
    for (let g = 0; g < wordMetrics.graphemes.length; g += 1) {
      const nextGrapheme = wordMetrics.graphemes[g];
      const nextChunk = [...chunkGraphemes, nextGrapheme];
      const nextWidth = measureGraphemesWidth(ctx, nextChunk, tracking);
      if (nextWidth > maxWidth && chunkGraphemes.length > 0) {
        wrapped.push({
          text: chunkGraphemes.join(''),
          graphemes: chunkGraphemes,
          width: measureGraphemesWidth(ctx, chunkGraphemes, tracking),
        });
        chunkGraphemes = [nextGrapheme];
      } else {
        chunkGraphemes = nextChunk;
      }
    }
    if (chunkGraphemes.length > 0) {
      currentGraphemes = chunkGraphemes;
      currentText = chunkGraphemes.join('');
      currentWidth = measureGraphemesWidth(ctx, chunkGraphemes, tracking);
    }
  }

  flushCurrent();
  return wrapped.length > 0 ? wrapped : [{ text: '', graphemes: [], width: 0 }];
}

function wrapTextBlock(ctx, text, fontWeight, fontSize, tracking, fontFamily) {
  if (!text || text.trim() === '') return [];

  if (ctx) {
    ctx.font = buildFontString(fontWeight, fontSize, fontFamily);
    setCanvasLetterSpacing(ctx, tracking);
  }

  try {
    const paragraphs = text.replace(/\r\n?/g, '\n').split('\n');
    const lines = [];
    for (let i = 0; i < paragraphs.length; i += 1) {
      const paraLines = wrapParagraph(ctx, paragraphs[i], MAX_TEXT_WIDTH, tracking);
      for (let j = 0; j < paraLines.length; j += 1) {
        lines.push(paraLines[j]);
      }
    }
    return lines;
  } finally {
    if (ctx) {
      setCanvasLetterSpacing(ctx, 0);
    }
  }
}

function computeBlockHeight(lineCount, fontSize, lineHeight) {
  if (lineCount <= 0) return 0;
  return (lineCount - 1) * lineHeight + fontSize;
}

function assignLineCoordinates(rawLines, startX, startY, lineHeight) {
  return rawLines.map((line, index) => ({
    text: line.text,
    graphemes: line.graphemes,
    width: line.width,
    x: startX,
    y: startY + index * lineHeight,
  }));
}

export function getActiveFontFamily() {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return DEFAULT_FONT_FAMILY;
  }
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue('--font-story')
    .trim();
  return value || DEFAULT_FONT_FAMILY;
}

export async function ensureFontsReady() {
  if (typeof document === 'undefined' || !document.fonts) return;

  try {
    if (document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // Ignore font readiness errors.
  }

  const loads = [];
  try {
    for (const face of document.fonts) {
      const normalizedFamily = String(face.family || '')
        .replace(/^['"]|['"]$/g, '')
        .trim();
      if (normalizedFamily === 'CustomStory' && typeof face.load === 'function') {
        loads.push(face.load().catch(() => null));
      }
    }
  } catch {
    // Ignore iteration errors if FontFaceSet is unavailable.
  }

  if (loads.length > 0) {
    await Promise.all(loads);
  }
}

export function layoutTypography(state) {
  const scaleKey = state && SCALES[state.scale] ? state.scale : 'M';
  const scale = SCALES[scaleKey];
  const preset = state?.preset || 'bottom';
  const color = state?.color || COLORS.white;
  const fontFamily = getActiveFontFamily();
  const ctx = getMeasureContext();

  const rawPrimary = wrapTextBlock(
    ctx,
    state?.primaryText || '',
    scale.primaryWeight,
    scale.primarySize,
    scale.primaryTracking,
    fontFamily
  );

  const rawSecondary = wrapTextBlock(
    ctx,
    state?.secondaryText || '',
    scale.secondaryWeight,
    scale.secondarySize,
    scale.secondaryTracking,
    fontFamily
  );

  const primaryHeight = computeBlockHeight(
    rawPrimary.length,
    scale.primarySize,
    scale.primaryLineHeight
  );
  const secondaryHeight = computeBlockHeight(
    rawSecondary.length,
    scale.secondarySize,
    scale.secondaryLineHeight
  );

  const hasPrimary = rawPrimary.length > 0;
  const hasSecondary = rawSecondary.length > 0;
  const gap = hasPrimary && hasSecondary ? scale.blockGap : 0;

  let primaryY = TOP_ANCHOR_Y;
  let secondaryY = TOP_ANCHOR_Y;

  if (preset === 'top') {
    primaryY = TOP_ANCHOR_Y;
    secondaryY = hasPrimary
      ? primaryY + primaryHeight + gap
      : TOP_ANCHOR_Y;
  } else if (preset === 'bottom') {
    const totalHeight = primaryHeight + gap + secondaryHeight;
    const startY = BOTTOM_ANCHOR_Y - totalHeight;
    primaryY = startY;
    secondaryY = hasPrimary
      ? startY + primaryHeight + gap
      : BOTTOM_ANCHOR_Y - secondaryHeight;
  } else if (preset === 'split') {
    primaryY = TOP_ANCHOR_Y;
    secondaryY = BOTTOM_ANCHOR_Y - secondaryHeight;
  } else if (preset === 'center') {
    const totalHeight = primaryHeight + gap + secondaryHeight;
    const startY = OPTICAL_CENTER_Y - totalHeight / 2;
    primaryY = startY;
    secondaryY = hasPrimary
      ? startY + primaryHeight + gap
      : startY;
  }

  return {
    fontFamily,
    scale,
    preset,
    color,
    primary: {
      lines: assignLineCoordinates(
        rawPrimary,
        MARGIN_X,
        primaryY,
        scale.primaryLineHeight
      ),
      fontSize: scale.primarySize,
      fontWeight: scale.primaryWeight,
      lineHeight: scale.primaryLineHeight,
      tracking: scale.primaryTracking,
      alpha: 1,
      x: MARGIN_X,
      y: primaryY,
      height: primaryHeight,
    },
    secondary: {
      lines: assignLineCoordinates(
        rawSecondary,
        MARGIN_X,
        secondaryY,
        scale.secondaryLineHeight
      ),
      fontSize: scale.secondarySize,
      fontWeight: scale.secondaryWeight,
      lineHeight: scale.secondaryLineHeight,
      tracking: scale.secondaryTracking,
      alpha: scale.secondaryAlpha,
      x: MARGIN_X,
      y: secondaryY,
      height: secondaryHeight,
    },
  };
}

function drawTrackedLine(ctx, line, tracking) {
  if (supportsCanvasLetterSpacing(ctx)) {
    ctx.fillText(line.text, line.x, line.y);
    return;
  }
  let cursorX = line.x;
  for (let i = 0; i < line.graphemes.length; i += 1) {
    const g = line.graphemes[i];
    ctx.fillText(g, cursorX, line.y);
    cursorX += ctx.measureText(g).width + tracking;
  }
}

function drawEmptyPlaceholder(ctx, state, scaleX, fontFamily) {
  ctx.save();
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

  const cx = STORY_WIDTH / 2;
  const cy = STORY_HEIGHT / 2;
  const arm = 28;
  const lineW = 1 / (scaleX || 1);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();

  const hasAnyText =
    Boolean(state?.primaryText?.trim()) || Boolean(state?.secondaryText?.trim());
  if (!hasAnyText) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.font = buildFontString(500, 22, fontFamily);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('9:16  \u00B7  TAP TO LOAD PHOTO', cx, cy + 52);
  }
  ctx.restore();
}

function drawPhoto(ctx, state) {
  const rect = computeCoverRect(
    state.image.width,
    state.image.height,
    state.zoom,
    state.offsetX,
    state.offsetY
  );
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(state.image.source, rect.dx, rect.dy, rect.drawW, rect.drawH);
  ctx.restore();
}

function drawSafeZones(ctx, state, scaleX, fontFamily) {
  const isBlackInk = (state?.color || '').toUpperCase() === COLORS.black;
  const guideColor = isBlackInk
    ? 'rgba(17, 17, 17, 0.38)'
    : 'rgba(255, 255, 255, 0.48)';
  const lineW = 1 / (scaleX || 1);
  const bottomSafeY = STORY_HEIGHT - SAFE_BOTTOM;

  ctx.save();
  setCanvasLetterSpacing(ctx, 0);
  ctx.strokeStyle = guideColor;
  ctx.fillStyle = guideColor;
  ctx.lineWidth = lineW;
  ctx.font = buildFontString(500, 20, fontFamily);

  // Top safe boundary (264 px)
  ctx.beginPath();
  ctx.moveTo(0, SAFE_TOP);
  ctx.lineTo(STORY_WIDTH, SAFE_TOP);
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(`${SAFE_TOP}`, STORY_WIDTH - MARGIN_X, SAFE_TOP + 8);

  // Bottom safe boundary (1728 px)
  ctx.beginPath();
  ctx.moveTo(0, bottomSafeY);
  ctx.lineTo(STORY_WIDTH, bottomSafeY);
  ctx.stroke();
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${bottomSafeY}`, STORY_WIDTH - MARGIN_X, bottomSafeY - 8);

  // Left axis (64 px) and right asymmetric 2/3 text column boundary (784 px)
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, 0);
  ctx.lineTo(MARGIN_X, STORY_HEIGHT);
  ctx.moveTo(TEXT_RIGHT_X, 0);
  ctx.lineTo(TEXT_RIGHT_X, STORY_HEIGHT);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${MARGIN_X}`, MARGIN_X + 10, SAFE_TOP + 8);
  ctx.fillText(`${TEXT_RIGHT_X}`, TEXT_RIGHT_X + 10, SAFE_TOP + 8);

  // Dashed optical center guide (896 px)
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(0, OPTICAL_CENTER_Y);
  ctx.lineTo(STORY_WIDTH, OPTICAL_CENTER_Y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

export function renderStory(ctx, state, options = { mode: 'preview' }) {
  const mode = options?.mode || 'preview';
  const scaleX = ctx.canvas.width / STORY_WIDTH;
  const scaleY = ctx.canvas.height / STORY_HEIGHT;
  const layout = layoutTypography(state);

  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.clearRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

  if (mode === 'preview') {
    if (state?.image?.source) {
      drawPhoto(ctx, state);
    } else {
      drawEmptyPlaceholder(ctx, state, scaleX, layout.fontFamily);
    }
  } else if (mode === 'story') {
    if (state?.image?.source) {
      drawPhoto(ctx, state);
    } else {
      ctx.save();
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
      ctx.restore();
    }
  }
  // mode === 'text': leaves canvas 100% transparent behind text.

  // Typography pass — flat Swiss ink only, zero shadows/strokes/pills.
  if (layout.primary.lines.length > 0 || layout.secondary.lines.length > 0) {
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = layout.color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    if (layout.primary.lines.length > 0) {
      ctx.globalAlpha = layout.primary.alpha;
      ctx.font = buildFontString(
        layout.primary.fontWeight,
        layout.primary.fontSize,
        layout.fontFamily
      );
      setCanvasLetterSpacing(ctx, layout.primary.tracking);
      for (let i = 0; i < layout.primary.lines.length; i += 1) {
        drawTrackedLine(ctx, layout.primary.lines[i], layout.primary.tracking);
      }
      setCanvasLetterSpacing(ctx, 0);
    }

    if (layout.secondary.lines.length > 0) {
      ctx.globalAlpha = layout.secondary.alpha;
      ctx.font = buildFontString(
        layout.secondary.fontWeight,
        layout.secondary.fontSize,
        layout.fontFamily
      );
      setCanvasLetterSpacing(ctx, layout.secondary.tracking);
      for (let i = 0; i < layout.secondary.lines.length; i += 1) {
        drawTrackedLine(
          ctx,
          layout.secondary.lines[i],
          layout.secondary.tracking
        );
      }
      setCanvasLetterSpacing(ctx, 0);
    }
    ctx.restore();
  }

  if (mode === 'preview' && state?.showGrid === true) {
    drawSafeZones(ctx, state, scaleX, layout.fontFamily);
  }

  ctx.restore();
}

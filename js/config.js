export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export const MARGIN_X = 64;
export const MAX_TEXT_WIDTH = 720;
export const TEXT_RIGHT_X = MARGIN_X + MAX_TEXT_WIDTH;

export const SAFE_TOP = 264;
export const SAFE_BOTTOM = 192;

export const TOP_ANCHOR_Y = SAFE_TOP + 48;
export const BOTTOM_ANCHOR_Y = STORY_HEIGHT - SAFE_BOTTOM - 48;
export const OPTICAL_CENTER_Y = 896;

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export const DEFAULT_FONT_FAMILY =
  "'CustomStory', 'Helvetica Neue', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif";

export const PRESETS = ['top', 'bottom', 'split', 'center'];

export const COLORS = {
  white: '#FFFFFF',
  black: '#111111',
};

export const SCALES = {
  S: {
    primarySize: 36,
    primaryWeight: 500,
    primaryLineHeight: 36 * 1.28,
    primaryTracking: -0.015 * 36,
    secondarySize: 30,
    secondaryWeight: 400,
    secondaryLineHeight: 30 * 1.28,
    secondaryTracking: 0,
    secondaryAlpha: 0.68,
    blockGap: 14,
  },
  M: {
    primarySize: 44,
    primaryWeight: 500,
    primaryLineHeight: 44 * 1.24,
    primaryTracking: -0.015 * 44,
    secondarySize: 34,
    secondaryWeight: 400,
    secondaryLineHeight: 34 * 1.26,
    secondaryTracking: 0,
    secondaryAlpha: 0.68,
    blockGap: 18,
  },
  L: {
    primarySize: 56,
    primaryWeight: 500,
    primaryLineHeight: 56 * 1.18,
    primaryTracking: -0.02 * 56,
    secondarySize: 38,
    secondaryWeight: 400,
    secondaryLineHeight: 38 * 1.24,
    secondaryTracking: 0,
    secondaryAlpha: 0.68,
    blockGap: 22,
  },
};

export function createInitialState() {
  return {
    image: null,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    primaryText: '',
    secondaryText: '',
    preset: 'bottom',
    scale: 'M',
    color: COLORS.white,
    showGrid: false,
  };
}

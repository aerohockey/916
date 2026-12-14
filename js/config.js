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

export const PRESETS = ['top', 'center', 'bottom'];

export const COLORS = {
  white: '#FFFFFF',
  black: '#111111',
};

export const SCALES = {
  S: {
    fontSize: 36,
    fontWeight: 500,
    lineHeight: 36 * 1.28,
    tracking: -0.015 * 36,
  },
  M: {
    fontSize: 44,
    fontWeight: 500,
    lineHeight: 44 * 1.24,
    tracking: -0.015 * 44,
  },
  L: {
    fontSize: 56,
    fontWeight: 500,
    lineHeight: 56 * 1.18,
    tracking: -0.02 * 56,
  },
};

export function createInitialState() {
  return {
    image: null,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    text: '',
    preset: 'bottom',
    scale: 'M',
    color: COLORS.white,
    showGrid: false,
  };
}

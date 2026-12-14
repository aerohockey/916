export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export const MARGIN_X = 64;
export const MAX_TEXT_WIDTH = 952;

export const SAFE_TOP = 269;
export const SAFE_BOTTOM = 346;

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
    primarySize: 44,
    primaryWeight: 500,
    primaryLineHeight: 54,
    primaryTracking: -0.66,
    secondarySize: 28,
    secondaryWeight: 400,
    secondaryLineHeight: 37,
    secondaryTracking: 0.28,
    secondaryAlpha: 0.68,
    blockGap: 22,
  },
  M: {
    primarySize: 58,
    primaryWeight: 500,
    primaryLineHeight: 68,
    primaryTracking: -1.16,
    secondarySize: 32,
    secondaryWeight: 400,
    secondaryLineHeight: 42,
    secondaryTracking: 0.32,
    secondaryAlpha: 0.68,
    blockGap: 28,
  },
  L: {
    primarySize: 76,
    primaryWeight: 500,
    primaryLineHeight: 87,
    primaryTracking: -1.9,
    secondarySize: 36,
    secondaryWeight: 400,
    secondaryLineHeight: 46,
    secondaryTracking: 0.18,
    secondaryAlpha: 0.68,
    blockGap: 34,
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

const CUSTOM_TITLE_BAR = process.platform === 'win32';

const CONFIG = {
  APP_URL: 'https://uncs.info/',
  APP_DOMAINS: ['uncs.info', 'uncs.vip'],
  TITLE_BAR_COLOR: '#202020',
  CUSTOM_TITLE_BAR,
  TITLE_BAR_HEIGHT: CUSTOM_TITLE_BAR ? 32 : 0,
  MENU_WIDTH: 240,
  MENU_HEIGHT: 267,
  REOPEN_GUARD_MS: 300,
  UPDATE_CHECK_MS: 1_800_000,
  PROMPT_WIDTH: 380,
  PROMPT_HEIGHT: 150,
  PROMPT_MARGIN: 2,
  ICON_SIZE: 128,
  DATA_PNG: 'data:image/png;base64,',
  MAX_ICON_BYTES: 5_000_000,
  MAX_DATA_CHARS: 100_000,
  FETCH_TIMEOUT_MS: 10_000,
  MAX_OPEN: 50,
  PNG_MAGIC: [0x89, 0x50, 0x4e, 0x47],
  JPG_MAGIC: [0xff, 0xd8, 0xff],
} as const;

export default CONFIG;

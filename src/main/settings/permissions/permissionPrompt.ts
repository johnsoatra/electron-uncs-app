import { join } from 'path';
import { BrowserWindow, ipcMain, WebContents, WebContentsView } from 'electron';
import CONFIG from '../../../constants/config';
import { AskChoice, MediaKey, PermissionAsk } from './permissions';
import { loadPage } from '../../utils';

type Entry = {
  host: string;
  keys: MediaKey[];
  resolvers: ((choice: AskChoice) => void)[];
};

const CHOICES: unknown[] = ['allow', 'block', 'dismiss'];

export function createPermissionPrompt(
  mainWindow: BrowserWindow,
  site: WebContents,
): PermissionAsk {
  const view = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, '../preload/prompt.js'),
      sandbox: true,
    },
  });
  view.setBackgroundColor('#00000000');
  view.setVisible(false);
  mainWindow.contentView.addChildView(view);
  const queue: Entry[] = [];
  let current: Entry | null = null;
  const layout = (): void => {
    const { width } = mainWindow.contentView.getBounds();
    view.setBounds({
      x: CONFIG.PROMPT_MARGIN,
      y: CONFIG.TITLE_BAR_HEIGHT + CONFIG.PROMPT_MARGIN,
      width: Math.max(0, Math.min(CONFIG.PROMPT_WIDTH, width - CONFIG.PROMPT_MARGIN * 2)),
      height: CONFIG.PROMPT_HEIGHT,
    });
  };
  layout();
  mainWindow.contentView.on('bounds-changed', layout);
  const ready = new Promise<void>((resolve) => {
    view.webContents.once('did-finish-load', () => resolve());
  });
  const next = async (): Promise<void> => {
    if (current) return;
    const entry = queue.shift();
    if (!entry) return;
    current = entry;
    await ready;
    if (mainWindow.isDestroyed()) return;
    view.webContents.send('prompt:show', entry.host, entry.keys);
    mainWindow.contentView.addChildView(view);
    view.setVisible(true);
  };
  ipcMain.removeAllListeners('prompt:answer');
  ipcMain.on('prompt:answer', (event, choice) => {
    if (event.sender !== view.webContents || !current || !CHOICES.includes(choice)) return;
    const entry = current;
    current = null;
    view.setVisible(false);
    entry.resolvers.forEach((resolve) => resolve(choice as AskChoice));
    if (!site.isDestroyed()) site.focus();
    next().catch(() => undefined);
  });
  view.webContents.on('will-navigate', (event) => event.preventDefault());
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  loadPage(view.webContents, 'prompt.html');
  return (host, keys) =>
    new Promise((resolve) => {
      const signature = keys.join();
      const same = (entry: Entry | null): boolean => {
        return !!entry && entry.host === host && entry.keys.join() === signature;
      };
      const existing = same(current) ? current : queue.find(same);
      if (existing) {
        existing.resolvers.push(resolve);
        return;
      }
      queue.push({ host, keys, resolvers: [resolve] });
      next().catch(() => undefined);
    });
}

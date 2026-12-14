import { join } from 'path';
import { BrowserWindow, shell, WebContents } from 'electron';
import { is } from '@electron-toolkit/utils';
import CONFIG from '../../constants/config';

export function focusWindow(window: BrowserWindow): void {
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

export function loadPage(contents: WebContents, name: string): void {
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    contents.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/${name}`);
  } else {
    contents.loadFile(join(__dirname, `../renderer/${name}`));
  }
}

export function isAppUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    if (['about:', 'blob:', 'data:'].includes(protocol)) return true;
    return (
      ['http:', 'https:'].includes(protocol) &&
      CONFIG.APP_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))
    );
  } catch {
    return false;
  }
}

export function openExternally(url: string): void {
  if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url);
}

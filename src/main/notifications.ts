import { join } from 'path';
import { createHash } from 'crypto';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { pathToFileURL } from 'url';
import { app, BrowserWindow, ipcMain, net, Notification, WebContents } from 'electron';
import CONFIG from '../constants/config';
import { PermissionsStore } from './settings/permissions/permissions';
import { OthersStore } from './settings/others';
import { focusWindow } from './utils';

type Payload = {
  title: string;
  body: string | null;
  data: string | null;
  icon: string | null;
};

function text(value: unknown, limit: number): string | null {
  return typeof value === 'string' && value.length <= limit ? value : null;
}

function parsePayload(raw: unknown): Payload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { title, body, data, icon } = raw as Record<string, unknown>;
  const safeTitle = text(title, 512);
  if (!safeTitle) return null;
  let json: string | null = null;
  const dataText = text(data, CONFIG.MAX_DATA_CHARS);
  if (dataText) {
    try {
      json = JSON.stringify(JSON.parse(dataText));
    } catch {
      json = null;
    }
  }
  return {
    title: safeTitle,
    body: text(body, 2048),
    data: json,
    icon: text(icon, CONFIG.MAX_ICON_BYTES * 2),
  };
}

function imageExtension(bytes: Buffer): 'png' | 'jpg' | null {
  if (CONFIG.PNG_MAGIC.every((byte, index) => bytes[index] === byte)) return 'png';
  if (CONFIG.JPG_MAGIC.every((byte, index) => bytes[index] === byte)) return 'jpg';
  return null;
}

async function loadBytes(url: string, trusted: (url: string) => boolean): Promise<Buffer | null> {
  if (url.startsWith(CONFIG.DATA_PNG))
    return Buffer.from(url.slice(CONFIG.DATA_PNG.length), 'base64');
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const response = await net.fetch(url, {
      credentials: trusted(url) ? 'include' : 'omit',
      signal: AbortSignal.timeout(CONFIG.FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    if (Number(response.headers.get('content-length') ?? 0) > CONFIG.MAX_ICON_BYTES) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length <= CONFIG.MAX_ICON_BYTES ? bytes : null;
  } catch {
    return null;
  }
}

async function iconFile(url: string, trusted: (url: string) => boolean): Promise<string | null> {
  const dir = join(app.getPath('userData'), 'notification-icons');
  const key = createHash('sha1').update(url).digest('hex');
  for (const extension of ['png', 'jpg']) {
    const cached = join(dir, `${key}.${extension}`);
    if (existsSync(cached)) return cached;
  }
  const bytes = await loadBytes(url, trusted);
  const extension = bytes && imageExtension(bytes);
  if (!bytes || !extension) return null;
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${key}.${extension}`);
  writeFileSync(path, bytes);
  return path;
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function toastXml({ title, body }: Payload, iconPath: string | null): string {
  const image = iconPath
    ? `<image placement="appLogoOverride" hint-crop="circle" src="${escapeXml(pathToFileURL(iconPath).href)}"/>`
    : '';
  const lines = [title, body].filter((line): line is string => !!line);
  const content = lines.map((line) => `<text>${escapeXml(line)}</text>`).join('');
  return `<toast><visual><binding template="ToastGeneric">${image}${content}</binding></visual></toast>`;
}

export function setupNotifications(
  window: BrowserWindow,
  site: WebContents,
  store: PermissionsStore,
  others: OthersStore,
  trusted: (url: string) => boolean,
): void {
  const open = new Set<Notification>();
  window.on('focus', () => window.flashFrame(false));
  others.subscribe(() => {
    if (!others.get().flashIcon) window.flashFrame(false);
  });
  const show = async (payload: Payload): Promise<void> => {
    const iconPath = payload.icon ? await iconFile(payload.icon, trusted) : null;
    if (!store.get().notifications || window.isDestroyed() || open.size >= CONFIG.MAX_OPEN) return;
    const notification = new Notification(
      process.platform === 'win32'
        ? { title: payload.title, body: payload.body ?? '', toastXml: toastXml(payload, iconPath) }
        : { title: payload.title, body: payload.body ?? '', icon: iconPath ?? undefined },
    );
    open.add(notification);
    const release = (): void => {
      open.delete(notification);
    };
    notification.on('close', release);
    notification.on('failed', release);
    notification.on('click', () => {
      release();
      focusWindow(window);
      if (!payload.data) return;
      site
        .executeJavaScript(
          `navigator.serviceWorker?.dispatchEvent(new MessageEvent('message', { data: ${payload.data} }))`,
        )
        .catch(() => undefined);
    });
    notification.show();
    const unattended = !window.isFocused() || window.isMinimized();
    if (others.get().flashIcon && unattended) window.flashFrame(true);
  };
  ipcMain.removeAllListeners('notify:show');
  ipcMain.on('notify:show', (event, raw) => {
    const frame = event.senderFrame;
    if (!Notification.isSupported() || event.sender !== site || !frame) return;
    if (frame !== site.mainFrame || !/^https?:/i.test(frame.url) || !trusted(frame.url)) return;
    const payload = parsePayload(raw);
    if (!payload || !store.get().notifications) return;
    show(payload).catch(() => undefined);
  });
}

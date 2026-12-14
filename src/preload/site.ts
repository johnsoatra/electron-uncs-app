import { contextBridge, ipcRenderer } from 'electron';
import CONFIG from '../constants/config';

function toPng(icon: string | null): Promise<string | null> {
  if (!icon || !icon.startsWith('data:image/svg+xml')) return Promise.resolve(icon);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = CONFIG.ICON_SIZE;
      canvas.height = CONFIG.ICON_SIZE;
      canvas.getContext('2d')?.drawImage(image, 0, 0, CONFIG.ICON_SIZE, CONFIG.ICON_SIZE);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => resolve(null);
    image.src = icon;
  });
}

function absolute(icon: string | null): string | null {
  if (!icon || icon.startsWith('data:')) return icon;
  try {
    return new URL(icon, location.href).href;
  } catch {
    return null;
  }
}

async function send(
  title: string,
  body: string | null,
  data: string | null,
  icon: string | null,
): Promise<void> {
  ipcRenderer.send('notify:show', { title, body, data, icon: await toPng(absolute(icon)) });
}

function install(forward: typeof send): void {
  const proto = window.ServiceWorkerRegistration?.prototype;
  if (!proto) return;
  proto.showNotification = function (title: string, options?: NotificationOptions) {
    let data: string | null;
    try {
      data = options?.data === undefined ? null : (JSON.stringify(options.data) ?? null);
    } catch {
      data = null;
    }
    return forward(
      String(title),
      options?.body ? String(options.body) : null,
      data,
      options?.icon ? String(options.icon) : null,
    );
  };
  proto.getNotifications = () => Promise.resolve([]);
}

contextBridge.executeInMainWorld({ func: install, args: [send] });

import { join } from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { app, session, WebContents } from 'electron';

export type Permissions = {
  notifications: boolean;
  camera: boolean;
  microphone: boolean;
  sound: boolean;
};

export type MediaKey = 'camera' | 'microphone';

export type AskChoice = 'allow' | 'block' | 'dismiss';

export type PermissionAsk = (host: string, keys: MediaKey[]) => Promise<AskChoice>;

export type PermissionsStore = {
  get: () => Permissions;
  toggle: (key: keyof Permissions) => void;
  reset: () => void;
  subscribe: (listener: () => void) => void;
};

type Blocked = Record<MediaKey, boolean>;

const DEFAULTS: Permissions = {
  notifications: true,
  camera: false,
  microphone: false,
  sound: false,
};

const NOT_BLOCKED: Blocked = { camera: false, microphone: false };

const MEDIA_KEYS: MediaKey[] = ['camera', 'microphone'];

export const PERMISSION_KEYS = Object.keys(DEFAULTS) as (keyof Permissions)[];

function permissionsFile(): string {
  return join(app.getPath('userData'), 'permissions.json');
}

function isMedia(key: keyof Permissions): key is MediaKey {
  return MEDIA_KEYS.includes(key as MediaKey);
}

function mediaKey(type: string): MediaKey {
  return type === 'video' ? 'camera' : 'microphone';
}

function hostOf(url: string | undefined): string {
  try {
    return new URL(url ?? '').host || 'This site';
  } catch {
    return 'This site';
  }
}

function readSaved(): { state: Permissions; blocked: Blocked } {
  try {
    const saved = JSON.parse(readFileSync(permissionsFile(), 'utf8'));
    return {
      state: Object.fromEntries(
        PERMISSION_KEYS.map((key) => [
          key,
          typeof saved[key] === 'boolean' ? saved[key] : DEFAULTS[key],
        ]),
      ) as Permissions,
      blocked: {
        camera: saved.blocked?.camera === true,
        microphone: saved.blocked?.microphone === true,
      },
    };
  } catch {
    return { state: { ...DEFAULTS }, blocked: { ...NOT_BLOCKED } };
  }
}

export function setupPermissions(site: WebContents, ask: PermissionAsk): PermissionsStore {
  const { state, blocked } = readSaved();
  const listeners = new Set<() => void>();
  const save = (): void => {
    site.setAudioMuted(!state.sound);
    writeFileSync(permissionsFile(), JSON.stringify({ ...state, blocked }));
    listeners.forEach((listener) => listener());
  };
  const allowed = (mediaTypes: string[]): boolean => {
    return mediaTypes.every((type) => state[mediaKey(type)]);
  };
  session.defaultSession.setPermissionRequestHandler((_, permission, callback, details) => {
    if (permission === 'notifications') return callback(state.notifications);
    if (permission === 'media') {
      const types = 'mediaTypes' in details && details.mediaTypes ? details.mediaTypes : [];
      const needed = MEDIA_KEYS.filter(
        (key) => !state[key] && types.some((type) => mediaKey(type) === key),
      );
      if (!needed.length) return callback(true);
      if (needed.some((key) => blocked[key])) return callback(false);
      ask(hostOf(details.requestingUrl), needed)
        .then((choice) => {
          if (choice !== 'dismiss') {
            needed.forEach((key) => {
              state[key] = choice === 'allow';
              blocked[key] = choice === 'block';
            });
            save();
          }
          callback(choice === 'allow');
        })
        .catch(() => callback(false));
      return;
    }
    callback(true);
  });
  session.defaultSession.setPermissionCheckHandler((_, permission, __, details) => {
    if (permission === 'notifications') return state.notifications;
    if (permission === 'media') {
      const type = 'mediaType' in details ? details.mediaType : 'unknown';
      return type === 'unknown' ? state.camera || state.microphone : allowed([type as string]);
    }
    return true;
  });
  site.setAudioMuted(!state.sound);
  return {
    get: () => ({ ...state }),
    toggle: (key) => {
      state[key] = !state[key];
      if (isMedia(key)) blocked[key] = !state[key];
      save();
    },
    reset: () => {
      Object.assign(state, DEFAULTS);
      Object.assign(blocked, NOT_BLOCKED);
      save();
    },
    subscribe: (listener) => {
      listeners.add(listener);
    },
  };
}

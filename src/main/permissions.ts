import { join } from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { app, session, WebContents } from 'electron';

export type Permissions = {
  notifications: boolean;
  camera: boolean;
  microphone: boolean;
  sound: boolean;
};

export type PermissionsStore = {
  get: () => Permissions;
  toggle: (key: keyof Permissions) => void;
  reset: () => void;
};

const DEFAULTS: Permissions = {
  notifications: true,
  camera: false,
  microphone: false,
  sound: false,
};

export const PERMISSION_KEYS = Object.keys(DEFAULTS) as (keyof Permissions)[];

function permissionsFile(): string {
  return join(app.getPath('userData'), 'permissions.json');
}

function readPermissions(): Permissions {
  try {
    const saved = JSON.parse(readFileSync(permissionsFile(), 'utf8'));
    return Object.fromEntries(
      PERMISSION_KEYS.map((key) => [
        key,
        typeof saved[key] === 'boolean' ? saved[key] : DEFAULTS[key],
      ]),
    ) as Permissions;
  } catch {
    return { ...DEFAULTS };
  }
}

export function setupPermissions(site: WebContents): PermissionsStore {
  const state = readPermissions();
  const save = (): void => {
    site.setAudioMuted(!state.sound);
    writeFileSync(permissionsFile(), JSON.stringify(state));
  };
  const allowed = (mediaTypes: string[]): boolean => {
    return mediaTypes.every((type) => (type === 'video' ? state.camera : state.microphone));
  };
  session.defaultSession.setPermissionRequestHandler((_, permission, callback, details) => {
    if (permission === 'notifications') return callback(state.notifications);
    if (permission === 'media') {
      return callback(
        allowed('mediaTypes' in details && details.mediaTypes ? details.mediaTypes : []),
      );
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
      save();
    },
    reset: () => {
      Object.assign(state, DEFAULTS);
      save();
    },
  };
}

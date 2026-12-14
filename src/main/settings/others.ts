import { join } from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { app } from 'electron';

export type Others = {
  flashIcon: boolean;
};

export type OthersStore = {
  get: () => Others;
  toggle: (key: keyof Others) => void;
  subscribe: (listener: () => void) => void;
};

const DEFAULTS: Others = {
  flashIcon: true,
};

export const OTHER_KEYS = Object.keys(DEFAULTS) as (keyof Others)[];

function othersFile(): string {
  return join(app.getPath('userData'), 'others.json');
}

function readSaved(): Others {
  try {
    const saved = JSON.parse(readFileSync(othersFile(), 'utf8'));
    return Object.fromEntries(
      OTHER_KEYS.map((key) => [key, typeof saved[key] === 'boolean' ? saved[key] : DEFAULTS[key]]),
    ) as Others;
  } catch {
    return { ...DEFAULTS };
  }
}

export function setupOthers(): OthersStore {
  const state = readSaved();
  const listeners = new Set<() => void>();
  return {
    get: () => ({ ...state }),
    toggle: (key) => {
      state[key] = !state[key];
      writeFileSync(othersFile(), JSON.stringify(state));
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
    },
  };
}

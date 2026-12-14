declare global {
  interface Window {
    titleBar: {
      openMenu: (right: number, bottom: number) => void;
      onMenuOpen: (callback: (open: boolean) => void) => void;
    };
    updater: {
      onState: (
        callback: (state: { status: string; version: string; percent: number }) => void,
      ) => void;
      install: () => void;
    };
    permissionsMenu: {
      onState: (callback: (state: Record<string, boolean>) => void) => void;
      toggle: (key: string) => void;
      reset: () => void;
      close: () => void;
    };
    permissionPrompt: {
      onShow: (callback: (host: string, keys: string[]) => void) => void;
      answer: (choice: 'allow' | 'block' | 'dismiss') => void;
    };
  }
}

export {};

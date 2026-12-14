declare global {
  interface Window {
    titleBar: {
      openMenu: (right: number, bottom: number) => void;
      onMenuOpen: (callback: (open: boolean) => void) => void;
    };
    permissionsMenu: {
      onState: (callback: (state: Record<string, boolean>) => void) => void;
      toggle: (key: string) => void;
      reset: () => void;
      close: () => void;
    };
  }
}

export {};

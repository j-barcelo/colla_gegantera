import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';

export interface SystemBarTheme {
  statusBar: SystemBarsStyle;
  navigationBar: SystemBarsStyle;
}

export const SYSTEM_BAR_THEMES = {
  lightBars: {
    statusBar: SystemBarsStyle.Light,
    navigationBar: SystemBarsStyle.Light,
  },
  darkBars: {
    statusBar: SystemBarsStyle.Dark,
    navigationBar: SystemBarsStyle.Dark,
  },
  profileBars: {
    statusBar: SystemBarsStyle.Dark,
    navigationBar: SystemBarsStyle.Light,
  },
  lightTopDarkBottomBars: {
    statusBar: SystemBarsStyle.Light,
    navigationBar: SystemBarsStyle.Dark,
  },
} as const satisfies Record<string, SystemBarTheme>;

let routeTheme: SystemBarTheme = SYSTEM_BAR_THEMES.lightBars;
let lastAppliedTheme: SystemBarTheme | null = null;
const modalStack: Array<{ key: string; theme: SystemBarTheme }> = [];

const ROUTE_SYSTEM_BAR_THEMES: Record<string, SystemBarTheme> = {
  '/login': SYSTEM_BAR_THEMES.darkBars,
  '/register': SYSTEM_BAR_THEMES.darkBars,
  '/forgot-password': SYSTEM_BAR_THEMES.darkBars,
  '/tabs/gallery': SYSTEM_BAR_THEMES.darkBars,
  '/tabs/profile': SYSTEM_BAR_THEMES.profileBars,
  '/connect': SYSTEM_BAR_THEMES.profileBars,
};

/**
 * Resolves the expected status/navigation bar contrast theme for an app route path.
 */
export function resolveRouteSystemBarsTheme(path: string): SystemBarTheme {
  const match = Object.entries(ROUTE_SYSTEM_BAR_THEMES).find(([prefix]) => path.startsWith(prefix));

  return match?.[1] ?? SYSTEM_BAR_THEMES.lightBars;
}

async function applySystemBarsTheme(theme: SystemBarTheme): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (lastAppliedTheme?.statusBar === theme.statusBar && lastAppliedTheme.navigationBar === theme.navigationBar) {
    return;
  }

  try {
    await Promise.all([
      SystemBars.setStyle({ bar: SystemBarType.StatusBar, style: theme.statusBar }),
      SystemBars.setStyle({ bar: SystemBarType.NavigationBar, style: theme.navigationBar }),
    ]);
    lastAppliedTheme = theme;
  } catch {
    // Ignore when SystemBars plugin is unavailable
  }
}

/**
 * Updates the active route theme and applies it when no fullscreen modal overrides it.
 */
export async function syncRouteSystemBars(path: string): Promise<void> {
  routeTheme = resolveRouteSystemBarsTheme(path);
  if (modalStack.length > 0) return;

  await applySystemBarsTheme(routeTheme);
}

/**
 * Pushes a fullscreen modal system-bar theme override onto the stack.
 */
export async function pushModalSystemBars(key: string, theme: SystemBarTheme): Promise<void> {
  const existingIndex = modalStack.findIndex((entry) => entry.key === key);
  if (existingIndex !== -1) modalStack.splice(existingIndex, 1);

  modalStack.push({ key, theme });
  await applySystemBarsTheme(theme);
}

/**
 * Pops a fullscreen modal system-bar override and restores the underlying theme.
 */
export async function popModalSystemBars(key: string): Promise<void> {
  const existingIndex = modalStack.findIndex((entry) => entry.key === key);
  if (existingIndex === -1) return;

  modalStack.splice(existingIndex, 1);
  const nextTheme = modalStack.at(-1)?.theme ?? routeTheme;
  await applySystemBarsTheme(nextTheme);
}

/**
 * Resets internal route and modal state (intended for unit tests).
 */
export function resetSystemBarsState(): void {
  routeTheme = SYSTEM_BAR_THEMES.lightBars;
  lastAppliedTheme = null;
  modalStack.length = 0;
}

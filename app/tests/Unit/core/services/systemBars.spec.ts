import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  popModalSystemBars,
  pushModalSystemBars,
  resetSystemBarsState,
  resolveRouteSystemBarsTheme,
  syncRouteSystemBars,
  SYSTEM_BAR_THEMES,
} from '@/core/services/systemBars';

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: vi.fn(),
  },
  SystemBars: {
    setStyle: vi.fn().mockResolvedValue(undefined),
  },
  SystemBarsStyle: {
    Dark: 'DARK',
    Light: 'LIGHT',
    Default: 'DEFAULT',
  },
  SystemBarType: {
    StatusBar: 'StatusBar',
    NavigationBar: 'NavigationBar',
  },
}));

describe('systemBars.ts service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSystemBarsState();
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  });

  it('resolves expected system bar themes for routes', () => {
    expect(resolveRouteSystemBarsTheme('/tabs/home')).toEqual(SYSTEM_BAR_THEMES.lightBars);
    expect(resolveRouteSystemBarsTheme('/admin')).toEqual(SYSTEM_BAR_THEMES.lightBars);
    expect(resolveRouteSystemBarsTheme('/tabs/profile')).toEqual(SYSTEM_BAR_THEMES.profileBars);
    expect(resolveRouteSystemBarsTheme('/tabs/gallery')).toEqual(SYSTEM_BAR_THEMES.darkBars);
    expect(resolveRouteSystemBarsTheme('/login')).toEqual(SYSTEM_BAR_THEMES.darkBars);
    expect(resolveRouteSystemBarsTheme('/register')).toEqual(SYSTEM_BAR_THEMES.darkBars);
    expect(SYSTEM_BAR_THEMES.lightTopDarkBottomBars).toEqual({
      statusBar: SystemBarsStyle.Light,
      navigationBar: SystemBarsStyle.Dark,
    });
  });

  it('skips native SystemBars calls on web platforms', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);

    await syncRouteSystemBars('/tabs/profile');

    expect(SystemBars.setStyle).not.toHaveBeenCalled();
  });

  it('applies status and navigation bar styles when route changes on native platforms', async () => {
    await syncRouteSystemBars('/tabs/profile');

    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.StatusBar,
      style: SystemBarsStyle.Dark,
    });
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.NavigationBar,
      style: SystemBarsStyle.Light,
    });
  });

  it('pushes and pops nested modal overrides and restores underlying route theme', async () => {
    await syncRouteSystemBars('/tabs/profile');
    vi.clearAllMocks();

    await pushModalSystemBars('user-detail', SYSTEM_BAR_THEMES.darkBars);
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.NavigationBar,
      style: SystemBarsStyle.Dark,
    });

    await pushModalSystemBars('confirm-modal', SYSTEM_BAR_THEMES.lightBars);
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.StatusBar,
      style: SystemBarsStyle.Light,
    });

    vi.clearAllMocks();
    await popModalSystemBars('confirm-modal');
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.StatusBar,
      style: SystemBarsStyle.Dark,
    });
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.NavigationBar,
      style: SystemBarsStyle.Dark,
    });

    vi.clearAllMocks();
    await popModalSystemBars('user-detail');
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.StatusBar,
      style: SystemBarsStyle.Dark,
    });
    expect(SystemBars.setStyle).toHaveBeenCalledWith({
      bar: SystemBarType.NavigationBar,
      style: SystemBarsStyle.Light,
    });
  });

  it('skips redundant native calls when the resolved system bar theme is already active', async () => {
    await syncRouteSystemBars('/tabs/home');
    await pushModalSystemBars('detail', SYSTEM_BAR_THEMES.darkBars);
    await pushModalSystemBars('edit', SYSTEM_BAR_THEMES.darkBars);

    vi.clearAllMocks();
    await popModalSystemBars('detail');

    expect(SystemBars.setStyle).not.toHaveBeenCalled();
  });
});

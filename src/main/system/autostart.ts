import { app } from 'electron';

export function setAutostart(enabled: boolean): void {
  if (app.isPackaged || process.env.DESKTOP_CAT_DEV_AUTOSTART === '1') {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
    });
  }
}

export function autostartEnabled(): boolean {
  return app.getLoginItemSettings().openAtLogin;
}

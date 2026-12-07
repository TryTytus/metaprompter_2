import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron';
import { createChatGPT } from './chatgpt.mjs';

const scheme = 'tekstownik';
const windowUrl = 'tekstownik://app/index.html';
const dist = resolve(import.meta.dirname, 'dist');
const usageUrl = 'https://chatgpt.com/settings/usage';
let window;

protocol.registerSchemesAsPrivileged([
  { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());

  app.whenReady().then(async () => {
    const chatgpt = await createChatGPT(join(app.getPath('userData'), 'chatgpt'), shell.openExternal);

    protocol.handle(scheme, request => {
      const url = new URL(request.url);
      const path = resolve(dist, '.' + decodeURIComponent(url.pathname));
      if (url.host !== 'app' || request.method !== 'GET' || !path.startsWith(dist + sep)) {
        return new Response(null, { status: 404 });
      }
      return net.fetch(pathToFileURL(path).href);
    });

    window = new BrowserWindow({
      title: 'Tekstownik',
      width: 900,
      height: 840,
      minWidth: 430,
      minHeight: 560,
      backgroundColor: '#f6f7f2',
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(import.meta.dirname, 'preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    const contents = window.webContents;
    contents.on('will-navigate', event => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    contents.session.setPermissionCheckHandler(() => false);

    function handle(channel, action) {
      ipcMain.handle('tekstownik:' + channel, async (event, ...args) => {
        if (event.sender !== contents || event.senderFrame !== contents.mainFrame ||
            event.senderFrame?.url !== windowUrl) {
          throw new Error('Dostęp do funkcji jest niedozwolony.');
        }
        try {
          return { data: await action(...args) };
        } catch (error) {
          return { error: error?.message || 'Nie udało się wykonać operacji.' };
        }
      });
    }

    handle('status', chatgpt.status);
    handle('login', async newAccount => {
      try {
        return await chatgpt.login(newAccount === true);
      } finally {
        if (!window.isDestroyed()) {
          if (window.isMinimized()) window.restore();
          window.focus();
        }
      }
    });
    handle('models', chatgpt.models);
    handle('send', chatgpt.send);
    handle('logout', chatgpt.logout);
    handle('usage', () => shell.openExternal(usageUrl));
    await window.loadURL(windowUrl);
  }).catch(() => {
    dialog.showErrorBox('Tekstownik', 'Nie udało się uruchomić aplikacji. Sprawdź, czy kompilacja zakończyła się poprawnie.');
    app.quit();
  });
}

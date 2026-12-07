import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron';
import { createChatGPT } from './chatgpt.mjs';
import { createOutputStore } from './output-store.mjs';

const scheme = 'metaprompter';
const windowUrl = `${scheme}://app/index.html`;
const dist = resolve(import.meta.dirname, 'dist');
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
    const outputRoot = app.isPackaged
      ? join(app.getPath('documents'), 'MetaPrompter', 'chat_output')
      : resolve(process.cwd(), 'chat_output');
    const output = createOutputStore(outputRoot);
    await output.ensure();
    const chatgpt = await createChatGPT(join(app.getPath('userData'), 'chatgpt'), shell.openExternal);

    protocol.handle(scheme, request => {
      const url = new URL(request.url);
      const path = resolve(dist, `.${decodeURIComponent(url.pathname)}`);
      if (url.host !== 'app' || request.method !== 'GET' || !path.startsWith(dist + sep)) {
        return new Response(null, { status: 404 });
      }
      return net.fetch(pathToFileURL(path).href);
    });

    window = new BrowserWindow({
      title: 'MetaPrompter',
      width: 1180,
      height: 820,
      minWidth: 760,
      minHeight: 600,
      backgroundColor: '#000000',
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
      ipcMain.handle(`${scheme}:${channel}`, async (event, ...args) => {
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
    handle('output-info', () => ({ path: output.root }));
    handle('list-files', output.listFiles);
    handle('read-file', output.read);
    handle('write-file', output.write);
    handle('create-prompt', output.createPrompt);
    handle('save-agent-result', output.saveAgentResult);
    handle('open-output', async () => {
      const error = await shell.openPath(output.root);
      if (error) throw new Error(error);
      return true;
    });

    await window.loadURL(windowUrl);
  }).catch(error => {
    dialog.showErrorBox('MetaPrompter', error?.message || 'Nie udało się uruchomić aplikacji.');
    app.quit();
  });
}

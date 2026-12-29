const { app, BrowserWindow, Menu, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// Register a privileged custom protocol so Vite ES modules, Web Audio,
// and localStorage work reliably offline without file:// CORS restrictions.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function registerDistProtocol() {
  const distDir = path.resolve(__dirname, '..', 'dist');

  protocol.handle('app', (request) => {
    const reqUrl = new URL(request.url);
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/' || relPath === '') {
      relPath = '/index.html';
    }
    const targetPath = path.resolve(distDir, '.' + relPath);
    if (!targetPath.startsWith(distDir)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(targetPath).toString());
  });
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Imperium Survivors: Devastation of Baal',
    backgroundColor: '#0b0a0a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  Menu.setApplicationMenu(null);

  win.once('ready-to-show', () => {
    win.show();
  });

  // Allow seamless F11 or Alt+Enter fullscreen toggle for desktop play
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown') {
      if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
        event.preventDefault();
        win.setFullScreen(!win.isFullScreen());
      }
    }
  });

  // Block unexpected popup windows
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.loadURL('app://game/index.html');
}

app.whenReady().then(() => {
  registerDistProtocol();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

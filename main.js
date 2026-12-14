const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');

let dirty = false;
ipcMain.on('dirty', (_e, v) => { dirty = !!v; });

function createWindow() {
  const win = new BrowserWindow({
    width: 1480,
    height: 900,
    minWidth: 1020,
    minHeight: 620,
    backgroundColor: '#17120d',
    title: 'Unique Tools',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#17120d', symbolColor: '#f0b93a', height: 46 },
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  win.setMenuBarVisibility(false);
  win.on('close', e => {
    if (dirty && dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Cancel', 'Close without saving'], defaultId: 0, cancelId: 0, title: 'Unsaved changes', message: 'You have unsaved changes in a GTA V file.' }) === 0) e.preventDefault();
  });
  win.loadFile('index.html');
  return win;
}

ipcMain.handle('pick-files', async (_e, mode) => {
  const r = await dialog.showOpenDialog({
    title: 'Open textures',
    properties: ['openFile', 'multiSelections'],
    filters: mode === 'gta'
      ? [{ name: 'GTA V files', extensions: ['ytd', 'ydd', 'ydr', 'yft', 'ypt'] }]
      : [
        { name: 'All supported', extensions: ['ytd', 'ydd', 'ydr', 'yft', 'ypt', 'dds', 'png', 'jpg', 'jpeg', 'bmp', 'webp'] },
        { name: 'GTA V files', extensions: ['ytd', 'ydd', 'ydr', 'yft', 'ypt'] },
        { name: 'Textures', extensions: ['dds', 'png', 'jpg', 'jpeg', 'bmp', 'webp'] }
      ]
  });
  return r.canceled ? [] : r.filePaths;
});

ipcMain.handle('pick-one', async (_e, title) => {
  const r = await dialog.showOpenDialog({ title, properties: ['openFile'], filters: [{ name: 'Images and DDS', extensions: ['dds', 'png', 'jpg', 'jpeg', 'bmp', 'webp'] }] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('pick-save', async (_e, name, ext) => {
  const r = await dialog.showSaveDialog({ title: 'Export', defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  return r.canceled ? null : r.filePath;
});

ipcMain.handle('pick-folder', async (_e, title) => {
  const r = await dialog.showOpenDialog({ title: title || 'Choose a folder', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

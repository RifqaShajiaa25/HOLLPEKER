/* WebDrop desktop (Windows / macOS / Linux).
   - Runs in the system tray, so reminders keep firing after the window is closed.
   - Starts with the computer (optional) and catches up after sleep.
   - No network needed: the schedule is stored locally in userData/schedule.json.
   - Shows the character on a transparent, click-through, always-on-top overlay,
     exactly like dropping onto the real desktop. */
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, screen, nativeImage, powerMonitor, session } = require('electron');
const { fileURLToPath } = require('url');
const path = require('path');
const fs = require('fs');

const WEB = path.join(__dirname, '..', 'web');
const ICON = path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const startHidden = process.argv.includes('--hidden');

let win = null, overlay = null, tray = null, quitting = false;
let state = { schedule: [], payload: { character: {}, settings: { sound: true, overlay: true, showFor: 8 } }, lastFired: Date.now() };

const file = () => path.join(app.getPath('userData'), 'schedule.json');
function load() { try { state = Object.assign(state, JSON.parse(fs.readFileSync(file(), 'utf8'))); } catch (e) { /* first run */ } }
function save() { try { fs.writeFileSync(file(), JSON.stringify(state)); } catch (e) { console.error('save failed', e); } }

if (!app.requestSingleInstanceLock()) app.quit();

// ---------- security ----------
// The windows only ever show WebDrop's own files: no navigation away, no new windows, no permission prompts.
// compare real file paths (not URL text): Windows may spell the same folder with other casing or escapes
const WEB_DIR = path.resolve(WEB) + path.sep;
const norm = p => (process.platform === 'win32' ? p.toLowerCase() : p);
const ours = url => {
  try {
    const u = new URL(url); if (u.protocol !== 'file:') return false;
    u.search = ''; u.hash = '';
    return norm(path.resolve(fileURLToPath(u))).startsWith(norm(WEB_DIR));
  } catch (e) { return false; }
};
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-navigate', (ev, url) => { if (!ours(url)) ev.preventDefault(); });
  wc.on('will-attach-webview', ev => ev.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
});
// IPC is only accepted from WebDrop's own pages
const trusted = e => { try { return ours(e.senderFrame.url); } catch (err) { return false; } };
const FIREBASE_HOSTS = ['identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'firestore.googleapis.com'];
app.on('second-instance', () => showWindow());
if (process.platform === 'win32') {
  app.setAppUserModelId('com.webdrop.reminders');
  // Chromium may think a transparent window is covered and stop drawing it: always draw the overlay
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 800, minWidth: 380, minHeight: 600, show: false,
    backgroundColor: '#05070f', title: 'WebDrop', icon: ICON, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, backgroundThrottling: false },
  });
  win.loadFile(path.join(WEB, 'index.html'));
  win.once('ready-to-show', () => { if (!startHidden) win.show(); });
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
}
function showWindow() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }

function createOverlay() {
  const { workArea } = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    x: workArea.x, y: workArea.y, width: workArea.width, height: workArea.height,
    transparent: true, frame: false, resizable: false, movable: false, hasShadow: false,
    skipTaskbar: true, focusable: true, alwaysOnTop: true, show: false, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, backgroundThrottling: false },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile(path.join(WEB, 'overlay.html'));
  const me = overlay;
  me.on('closed', () => { if (overlay === me) overlay = null; });
  setTimeout(() => { if (overlay === me) closeOverlay(); }, 3 * 60000);   // never leave an overlay behind
}

function drop(item) {
  const { settings } = state.payload;
  if (settings.overlay === false) return;
  const go = () => {
    if (!overlay) return;
    overlay.showInactive();
    // Windows can drop "always on top" when a window is shown again, leaving the character hidden behind
    // the app you're using: put it back on top every time
    overlay.setAlwaysOnTop(true, 'screen-saver');
    overlay.moveTop();
    overlay.webContents.send('overlay:drop', { item, ...state.payload });
  };
  if (!overlay) { createOverlay(); overlay.webContents.once('did-finish-load', go); } else go();
}
// a fresh overlay window for every reminder (closed when the character leaves), so it is always created on top
function closeOverlay() { if (overlay) { const o = overlay; overlay = null; o.destroy(); } }

function notify(item) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: item.title, body: item.body, icon: ICON, silent: true });
  n.on('click', () => showWindow());
  n.show();
}

function tick() {
  const now = Date.now();
  const due = state.schedule.filter(s => s.at <= now && s.at > state.lastFired);
  state.lastFired = now;
  state.schedule = state.schedule.filter(s => s.at > now);
  if (due.length) {
    const fresh = due.filter(s => now - s.at < 5 * 60000);
    fresh.forEach(notify);
    if (fresh.length) drop(fresh[fresh.length - 1]);
    if (win) win.webContents.send('wd:catchup');
  }
  save();
}

function buildTray() {
  let img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'tray.png'));
  if (img.isEmpty()) img = nativeImage.createFromPath(ICON);
  tray = new Tray(img.resize({ width: 18, height: 18 }));
  tray.setToolTip('WebDrop — reminders that hang around');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open WebDrop', click: showWindow },
    { label: 'Test drop-in', click: () => drop({ key: 'test@' + Date.now(), at: Date.now(), title: 'WebDrop', body: 'Time to drink water! 💧' }) },
    { type: 'separator' },
    { label: 'Quit', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', showWindow);
}

// ---------- IPC ----------
ipcMain.on('wd:sync', (_e, list, payload) => {
  if (!trusted(_e)) return;
  state.schedule = (Array.isArray(list) ? list : []).filter(s => s && typeof s.at === 'number');
  if (payload && payload.character) state.payload = payload;
  save();
});
ipcMain.on('wd:test', (_e, item, payload) => { if (!trusted(_e)) return; if (payload && payload.character) state.payload = payload; drop(item); });
ipcMain.on('wd:autostart', (_e, on) => {
  if (!trusted(_e)) return;
  if (!app.isPackaged) return; // only register the installed app, not the dev binary
  app.setLoginItemSettings({ openAtLogin: !!on, openAsHidden: true, args: ['--hidden'] });
});
// Network for anonymous usage counting (Firebase REST). Restricted to Google/Firebase hosts
// (and a local Firebase emulator during development).
ipcMain.handle('wd:http', async (_e, req) => {
  if (!trusted(_e) || !req || typeof req.url !== 'string') return { ok: false, status: 0 };
  try {
    const u = new URL(req.url);
    const okHost = FIREBASE_HOSTS.includes(u.hostname) && u.protocol === 'https:';
    const emu = !app.isPackaged && ['127.0.0.1', 'localhost'].includes(u.hostname);
    if (!okHost && !emu) return { ok: false, status: 0 };
    const res = await fetch(req.url, { method: req.method || 'POST', headers: req.headers || {}, body: req.body });
    let json = null; try { json = await res.json(); } catch (e) { /* empty body */ }
    return { ok: res.ok, status: res.status, json };
  } catch (e) { return { ok: false, status: 0 }; }
});
ipcMain.on('overlay:interactive', (_e, on) => { if (!trusted(_e)) return; if (overlay) overlay.setIgnoreMouseEvents(!on, { forward: true }); });
ipcMain.on('overlay:action', (_e, action, item) => {
  if (!trusted(_e) || !item || !['done', 'snooze'].includes(action)) return;
  if (action === 'snooze') { // schedule the snooze here too, so it works even before the UI re-syncs
    const mins = (state.payload.settings && state.payload.settings.snooze) || 10;
    state.schedule.push({ key: 'snz@' + Date.now(), at: Date.now() + mins * 60000, reminderId: item.reminderId, char: item.char, title: item.title, body: item.body });
    state.schedule.sort((a, b) => a.at - b.at); save();
  }
  if (win) win.webContents.send('wd:action', action, item);
});
ipcMain.on('overlay:finished', _e => { if (!trusted(_e)) return; closeOverlay(); });

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  load();
  createWindow();
  buildTray();
  tick();
  setInterval(tick, 10000);
  powerMonitor.on('resume', tick);
  powerMonitor.on('unlock-screen', tick);
  screen.on('display-metrics-changed', () => { if (overlay) { overlay.destroy(); overlay = null; } });
});
app.on('activate', showWindow);
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', e => e.preventDefault()); // keep running in the tray

const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { app, BrowserWindow, globalShortcut, ipcMain, Menu, net, protocol, screen, shell } = require("electron");

const appUrl = process.env.GRUPSTUDY_DESKTOP_URL || "http://127.0.0.1:3000";
const mainRoute = process.env.GRUPSTUDY_DESKTOP_MAIN_ROUTE || "/desktop";
const staticRoot = process.env.GRUPSTUDY_DESKTOP_STATIC_ROOT || path.join(app.getAppPath(), "apps", "desktop", "renderer", "out");
const useStaticBuild = app.isPackaged || process.env.GRUPSTUDY_DESKTOP_STATIC === "1";
const appScheme = "grupstudy";

protocol.registerSchemesAsPrivileged([
  {
    scheme: appScheme,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow;
let popoutWindow;
let companionWindow;
let companionEnabled = true;
let companionHideApp = true;
let companionRoomActive = false;
let companionPosition;
let companionControlsOpen = false;

const companionCompactSize = { width: 220, height: 282 };
const companionExpandedSize = { width: 360, height: 400 };

function routeToStaticPath(route = "/") {
  if (route === "/" || route === "") return "/index.html";
  return `${route.replace(/\/$/, "")}/index.html`;
}

function staticUrlForRoute(route = "/") {
  const routeUrl = new URL(route, `${appScheme}://app`);
  return `${appScheme}://app${routeToStaticPath(routeUrl.pathname)}${routeUrl.search}`;
}

function webPreferences() {
  return {
    preload: path.join(__dirname, "preload.js"),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
  };
}

function loadAppRoute(window, route = "/") {
  if (useStaticBuild) {
    return window.loadURL(staticUrlForRoute(route));
  }

  const url = new URL(route, appUrl);
  return window.loadURL(url.toString());
}

function routeFromDeepLink(url) {
  try {
    const target = new URL(url);
    if (target.protocol !== `${appScheme}:`) return null;
    if (target.host === "join") {
      const inviteCode = target.pathname.replace(/^\//, "") || target.searchParams.get("invite");
      return inviteCode ? `/desktop?invite=${encodeURIComponent(inviteCode)}` : "/desktop";
    }
    const inviteCode = target.searchParams.get("invite");
    return inviteCode ? `/desktop?invite=${encodeURIComponent(inviteCode)}` : null;
  } catch {
    return null;
  }
}

function openInviteRoute(route) {
  if (!route) return;
  if (!mainWindow) createMainWindow();
  loadAppRoute(mainWindow, route);
  mainWindow.show();
  mainWindow.focus();
}

function wireExternalLinks(window) {
  window.webContents.setWindowOpenHandler(({ url }) => {
    const target = new URL(url);
    const appOrigin = useStaticBuild ? `${appScheme}://app` : new URL(appUrl).origin;

    if (target.origin === appOrigin) {
      return { action: "allow" };
    }

    if (["https:", "http:", "mailto:"].includes(target.protocol)) {
      shell.openExternal(url);
    }

    return { action: "deny" };
  });
}

function registerStaticProtocol() {
  protocol.handle(appScheme, (request) => {
    const requestUrl = new URL(request.url);

    if (requestUrl.host !== "app") {
      return new Response("Unknown desktop app host", { status: 404 });
    }

    const requestedPath = decodeURIComponent(requestUrl.pathname);
    const normalizedPath =
      requestedPath === "/" || requestedPath === ""
        ? "/index.html"
        : requestedPath.endsWith("/")
          ? `${requestedPath}index.html`
          : path.extname(requestedPath)
            ? requestedPath
            : `${requestedPath}/index.html`;
    const filePath = path.resolve(staticRoot, `.${normalizedPath}`);
    const relativePath = path.relative(staticRoot, filePath);
    const isSafe = relativePath && !relativePath.startsWith("..") && !path.isAbsolute(relativePath);

    if (!isSafe) {
      return new Response("Blocked desktop asset path", { status: 400 });
    }

    return net.fetch(pathToFileURL(filePath).toString());
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 680,
    show: false,
    title: "grupstudy",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 16, y: 16 },
    autoHideMenuBar: true,
    backgroundColor: "#f7e6bd",
    webPreferences: webPreferences(),
  });

  wireExternalLinks(mainWindow);
  loadAppRoute(mainWindow, mainRoute);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = undefined;
    companionWindow?.hide();
  });

  mainWindow.on("blur", updateCompanionVisibility);
  mainWindow.on("focus", updateCompanionVisibility);
  mainWindow.on("minimize", updateCompanionVisibility);
  mainWindow.on("restore", updateCompanionVisibility);
  mainWindow.on("hide", updateCompanionVisibility);
  mainWindow.on("show", updateCompanionVisibility);

  return mainWindow;
}

function createPopoutWindow() {
  if (popoutWindow) {
    popoutWindow.show();
    popoutWindow.focus();
    return popoutWindow;
  }

  popoutWindow = new BrowserWindow({
    width: 420,
    height: 620,
    minWidth: 360,
    minHeight: 480,
    maxWidth: 520,
    show: false,
    title: "grupstudy companion",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 12, y: 12 },
    autoHideMenuBar: true,
    alwaysOnTop: true,
    backgroundColor: "#f7e6bd",
    webPreferences: webPreferences(),
  });

  popoutWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  popoutWindow.setAlwaysOnTop(true, "floating");
  wireExternalLinks(popoutWindow);
  loadAppRoute(popoutWindow, "/popout");

  popoutWindow.once("ready-to-show", () => {
    popoutWindow.show();
  });

  popoutWindow.on("closed", () => {
    popoutWindow = undefined;
  });

  return popoutWindow;
}

function createCompanionWindow() {
  if (companionWindow) return companionWindow;

  companionWindow = new BrowserWindow({
    width: companionCompactSize.width,
    height: companionCompactSize.height,
    minWidth: 180,
    minHeight: 220,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    skipTaskbar: true,
    hasShadow: false,
    title: "grupstudy avatar",
    autoHideMenuBar: true,
    backgroundColor: "#00000000",
    webPreferences: webPreferences(),
  });

  companionWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  companionWindow.setAlwaysOnTop(true, "screen-saver");
  companionWindow.setIgnoreMouseEvents(true, { forward: true });
  if (companionPosition) {
    const [safeX, safeY] = clampedCompanionPosition(companionPosition.x, companionPosition.y, companionWindow);
    companionWindow.setPosition(safeX, safeY, false);
  }
  wireExternalLinks(companionWindow);
  loadAppRoute(companionWindow, "/pet");

  companionWindow.on("blur", () => {
    companionWindow?.webContents.send("grupstudy:companion-close-controls");
  });

  companionWindow.on("closed", () => {
    companionWindow = undefined;
  });

  return companionWindow;
}

function clampedCompanionPosition(x, y, window = companionWindow) {
  if (!window || window.isDestroyed()) return [Math.round(x), Math.round(y)];
  const [width, height] = window.getSize();
  return clampedCompanionFrame(x, y, width, height);
}

function clampedCompanionFrame(x, y, width, height) {
  const display = screen.getDisplayMatching({ x, y, width, height });
  const bounds = display.workArea;
  const safeX = Math.max(bounds.x, Math.min(bounds.x + bounds.width - width, Math.round(x)));
  const safeY = Math.max(bounds.y, Math.min(bounds.y + bounds.height - height, Math.round(y)));
  return [safeX, safeY];
}

function currentCompactCompanionPosition() {
  if (companionPosition) return companionPosition;
  if (!companionWindow || companionWindow.isDestroyed()) return undefined;
  const [x, y] = companionWindow.getPosition();
  const [safeX, safeY] = clampedCompanionFrame(x, y, companionCompactSize.width, companionCompactSize.height);
  companionPosition = { x: safeX, y: safeY };
  return companionPosition;
}

function shouldShowCompanion() {
  if (!companionEnabled || !companionRoomActive || !mainWindow || mainWindow.isDestroyed()) return false;
  return mainWindow.isMinimized() || !mainWindow.isFocused() || !mainWindow.isVisible();
}

function updateCompanionVisibility() {
  if (!companionEnabled) {
    companionWindow?.hide();
    return;
  }

  if (shouldShowCompanion()) {
    const window = createCompanionWindow();
    const [x, y] = window.getPosition();
    const [safeX, safeY] = clampedCompanionPosition(x, y, window);
    window.setPosition(safeX, safeY, false);
    companionPosition = { x: safeX, y: safeY };
    if (!window.isVisible()) window.showInactive();
    window.setAlwaysOnTop(true, "screen-saver");
    if (companionHideApp && mainWindow?.isVisible() && !mainWindow.isMinimized()) {
      mainWindow.hide();
    }
    return;
  }

  companionWindow?.webContents.send("grupstudy:companion-close-controls");
  companionWindow?.hide();
}

function resizeCompanionWindow(open) {
  if (!companionWindow || companionWindow.isDestroyed()) return;
  companionControlsOpen = open === true;
  const size = companionControlsOpen ? companionExpandedSize : companionCompactSize;
  const anchor = currentCompactCompanionPosition();

  if (!companionControlsOpen && anchor) {
    const [safeX, safeY] = clampedCompanionFrame(anchor.x, anchor.y, companionCompactSize.width, companionCompactSize.height);
    companionPosition = { x: safeX, y: safeY };
    companionWindow.setSize(size.width, size.height, false);
    companionWindow.setPosition(safeX, safeY, false);
    return;
  }

  companionWindow.setSize(size.width, size.height, false);
  const baseX = anchor?.x ?? companionWindow.getPosition()[0];
  const baseY = anchor?.y ?? companionWindow.getPosition()[1];
  const [safeX, safeY] = clampedCompanionFrame(
    baseX - Math.round((companionExpandedSize.width - companionCompactSize.width) / 2),
    baseY,
    size.width,
    size.height,
  );
  companionWindow.setPosition(safeX, safeY, false);
}

function createAppMenu() {
  return Menu.buildFromTemplate([
    {
      label: "grupstudy",
      submenu: [
        { role: "about" },
        { type: "separator" },
        {
          label: "Open Companion",
          accelerator: "CommandOrControl+Shift+P",
          click: () => createPopoutWindow(),
        },
        {
          label: "Open Full Room",
          accelerator: "CommandOrControl+Shift+O",
          click: () => {
            if (!mainWindow) createMainWindow();
            mainWindow.show();
            mainWindow.focus();
          },
        },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Window",
      submenu: [
        { role: "minimize" },
        { role: "close" },
      ],
    },
  ]);
}

app.whenReady().then(() => {
  app.setAsDefaultProtocolClient(appScheme);

  if (useStaticBuild) {
    registerStaticProtocol();
  }

  Menu.setApplicationMenu(createAppMenu());
  createMainWindow();

  ipcMain.handle("grupstudy:open-full-room", () => {
    if (!mainWindow) createMainWindow();
    mainWindow.show();
    mainWindow.focus();
  });

  ipcMain.handle("grupstudy:open-popout", () => {
    createPopoutWindow();
  });

  ipcMain.handle("grupstudy:move-companion-by", (_event, delta) => {
    if (!companionWindow || companionWindow.isDestroyed()) return;
    const [x, y] = companionWindow.getPosition();
    const dx = Number(delta?.x) || 0;
    const dy = Number(delta?.y) || 0;
    const [safeX, safeY] = clampedCompanionPosition(x + dx, y + dy, companionWindow);
    if (companionControlsOpen) {
      const appliedDx = safeX - x;
      const appliedDy = safeY - y;
      const anchor = currentCompactCompanionPosition();
      if (anchor) {
        const [anchorX, anchorY] = clampedCompanionFrame(anchor.x + appliedDx, anchor.y + appliedDy, companionCompactSize.width, companionCompactSize.height);
        companionPosition = { x: anchorX, y: anchorY };
      }
    } else {
      companionPosition = { x: safeX, y: safeY };
    }
    companionWindow.setPosition(safeX, safeY, false);
  });

  ipcMain.handle("grupstudy:set-companion-controls-open", (_event, open) => {
    resizeCompanionWindow(open);
  });

  ipcMain.handle("grupstudy:set-companion-enabled", (_event, enabled) => {
    companionEnabled = enabled !== false;
    updateCompanionVisibility();
  });

  ipcMain.handle("grupstudy:set-companion-hide-app", (_event, enabled) => {
    companionHideApp = enabled !== false;
  });

  ipcMain.handle("grupstudy:set-companion-input-passthrough", (_event, passthrough) => {
    if (!companionWindow || companionWindow.isDestroyed()) return;
    companionWindow.setIgnoreMouseEvents(passthrough === true, { forward: true });
  });

  ipcMain.handle("grupstudy:set-companion-room-active", (_event, active) => {
    companionRoomActive = active === true;
    if (companionEnabled && companionRoomActive) createCompanionWindow();
    updateCompanionVisibility();
  });

  if (process.env.GRUPSTUDY_OPEN_POPOUT === "1") {
    createPopoutWindow();
  }

  globalShortcut.register("CommandOrControl+Shift+P", () => {
    createPopoutWindow();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
    updateCompanionVisibility();
  });
});

app.on("open-url", (event, url) => {
  event.preventDefault();
  openInviteRoute(routeFromDeepLink(url));
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

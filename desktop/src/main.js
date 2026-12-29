const { app, BrowserWindow, protocol, session, shell, Menu, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_SCHEME = "app";
const APP_HOST = "homichat";
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const API_URL = (process.env.HOMICHAT_API_URL || "https://iqchat-backend.onrender.com").replace(/\/+$/, "");

// Register app://homichat as a standard, secure origin before app is ready.
// Used as instant local renderer and offline fallback when Option B cloud URL is not set or unreachable.
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

if (process.platform === "win32") {
  app.setAppUserModelId("com.homichat.desktop");
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || "application/octet-stream";
}

function isExistingFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function resolveRendererAsset(rendererRoot, rawPathname) {
  let decodedPath = "/";
  try {
    decodedPath = decodeURIComponent(rawPathname || "/");
  } catch {
    decodedPath = "/";
  }

  const relativeClean = decodedPath.replace(/^\/+/, "");
  const directCandidate = path.resolve(rendererRoot, relativeClean);

  if (!directCandidate.startsWith(rendererRoot)) {
    return null;
  }

  if (isExistingFile(directCandidate)) {
    return directCandidate;
  }

  const htmlCandidate = `${directCandidate}.html`;
  if (isExistingFile(htmlCandidate)) {
    return htmlCandidate;
  }

  const indexCandidate = path.join(directCandidate, "index.html");
  if (isExistingFile(indexCandidate)) {
    return indexCandidate;
  }

  if (path.extname(directCandidate)) {
    return null;
  }

  const rootIndex = path.join(rendererRoot, "index.html");
  return isExistingFile(rootIndex) ? rootIndex : null;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Option B Cloud UI Resolver:
 * Checks HOMICHAT_WEB_URL or Render's /desktop-config (DESKTOP_WEB_URL env var on Render).
 * If a live HTTPS cloud frontend (e.g., Vercel) is configured and reachable, returns its URL
 * so all future UI updates appear instantaneously without reinstalling the .exe.
 * Otherwise falls back cleanly to the bundled app://homichat/ renderer.
 */
async function resolveTargetAppUrl() {
  if (process.env.HOMICHAT_DEV_URL) {
    return process.env.HOMICHAT_DEV_URL;
  }

  let candidateUrl = (process.env.HOMICHAT_WEB_URL || "").trim();
  if (!candidateUrl) {
    try {
      const cfgRes = await fetchWithTimeout(`${API_URL}/desktop-config`, { method: "GET" }, 3500);
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        if (cfg && typeof cfg.web_url === "string" && cfg.web_url.trim().startsWith("https://")) {
          candidateUrl = cfg.web_url.trim().replace(/\/+$/, "");
        }
      }
    } catch {
      // Offline or Render sleeping: fall back immediately to local bundled UI
    }
  }

  if (candidateUrl && (candidateUrl.startsWith("https://") || candidateUrl.startsWith("http://localhost"))) {
    try {
      const probe = await fetchWithTimeout(candidateUrl, { method: "GET" }, 3500);
      if (probe.ok) {
        return candidateUrl;
      }
    } catch {
      // Unreachable: fall back to bundled UI
    }
  }

  return `${APP_ORIGIN}/`;
}

let mainWindow = null;
let trustedRemoteOrigin = null;

function isInternalAppUrl(url) {
  if (!url) return false;
  if (url.startsWith(APP_ORIGIN)) return true;
  if (process.env.HOMICHAT_DEV_URL && url.startsWith(process.env.HOMICHAT_DEV_URL)) return true;
  if (trustedRemoteOrigin && url.startsWith(trustedRemoteOrigin)) return true;
  return false;
}

function getWindowIconPath() {
  const icoPath = path.join(__dirname, "..", "build", "icon.ico");
  if (isExistingFile(icoPath)) return icoPath;
  const pngPath = path.join(__dirname, "..", "build", "icon.png");
  if (isExistingFile(pngPath)) return pngPath;
  return undefined;
}

function getSessionBackupFile() {
  return path.join(app.getPath("userData"), "homichat-session-bridge.json");
}

function readBackedUpAuth() {
  try {
    const file = getSessionBackupFile();
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && parsed.user) return raw;
  } catch {}
  return null;
}

function writeBackedUpAuth(rawJson) {
  try {
    if (!rawJson) return;
    const parsed = JSON.parse(rawJson);
    if (parsed && parsed.token && parsed.user) {
      fs.writeFileSync(getSessionBackupFile(), rawJson, "utf-8");
    }
  } catch {}
}

function clearBackedUpAuth() {
  try {
    const file = getSessionBackupFile();
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  } catch {}
}

ipcMain.on("homichat:sync-auth", (_event, rawJson) => {
  if (!rawJson) {
    clearBackedUpAuth();
  } else {
    writeBackedUpAuth(rawJson);
  }
});

async function createMainWindow() {
  Menu.setApplicationMenu(null);

  const targetUrl = await resolveTargetAppUrl();
  try {
    const parsedTarget = new URL(targetUrl);
    if (parsedTarget.protocol === "https:" || parsedTarget.protocol === "http:") {
      trustedRemoteOrigin = parsedTarget.origin;
    }
  } catch {}

  mainWindow = new BrowserWindow({
    width: 1260,
    height: 820,
    minWidth: 420,
    minHeight: 640,
    title: "HomiChat",
    backgroundColor: "#0A1128",
    icon: getWindowIconPath(),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  // Bridge auth session seamlessly between local app://homichat and cloud DESKTOP_WEB_URL
  mainWindow.webContents.on("did-finish-load", async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const currentRaw = await mainWindow.webContents.executeJavaScript(
        `window.localStorage.getItem("homichat_auth")`,
        true
      );
      if (currentRaw) {
        writeBackedUpAuth(currentRaw);
      } else {
        const backupRaw = readBackedUpAuth();
        if (backupRaw) {
          await mainWindow.webContents.executeJavaScript(
            `if (!window.localStorage.getItem("homichat_auth")) {
               window.localStorage.setItem("homichat_auth", ${JSON.stringify(backupRaw)});
               window.location.reload();
             }`,
            true
          );
        }
      }
    } catch {}
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isInternalAppUrl(url) && (url.startsWith("http://") || url.startsWith("https://"))) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isInternalAppUrl(url) && (url.startsWith("http://") || url.startsWith("https://"))) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // Automatic fallback to bundled app://homichat/ if remote load ever fails mid-flight
  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _errorDesc, validatedURL, isMainFrame) => {
    if (isMainFrame && errorCode !== -3 && validatedURL && !validatedURL.startsWith(APP_ORIGIN)) {
      mainWindow?.loadURL(`${APP_ORIGIN}/`);
    }
  });

  mainWindow.loadURL(targetUrl);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// Enforce single application instance on Windows
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    const rendererRoot = path.resolve(__dirname, "..", "renderer");

    // Serve bundled Next.js static export over app://homichat
    protocol.handle(APP_SCHEME, async (request) => {
      try {
        const parsedUrl = new URL(request.url);
        const resolvedFile = resolveRendererAsset(rendererRoot, parsedUrl.pathname);
        if (!resolvedFile) {
          return new Response("Not Found", {
            status: 404,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
        const fileBuffer = await fs.promises.readFile(resolvedFile);
        return new Response(fileBuffer, {
          status: 200,
          headers: {
            "Content-Type": getMimeType(resolvedFile),
            "Cache-Control": "no-cache",
          },
        });
      } catch (err) {
        return new Response(`Internal Error: ${err?.message || "unknown"}`, {
          status: 500,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    });

    // Grant microphone (voice messages), notifications, and clipboard permissions to trusted HomiChat origins
    const allowedPermissions = new Set([
      "media",
      "audioCapture",
      "notifications",
      "clipboard-read",
      "clipboard-sanitized-write",
    ]);

    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      const reqUrl = webContents?.getURL() || "";
      callback(Boolean(isInternalAppUrl(reqUrl) && allowedPermissions.has(permission)));
    });

    // Ensure CORS headers allow app://homichat and cloud desktop origin against the online API
    const apiOriginPattern = `${API_URL}/*`;
    session.defaultSession.webRequest.onHeadersReceived(
      { urls: [apiOriginPattern] },
      (details, callback) => {
        const responseHeaders = { ...(details.responseHeaders || {}) };
        const reqOrigin = trustedRemoteOrigin || APP_ORIGIN;
        const existingAcaoKey = Object.keys(responseHeaders).find(
          (k) => k.toLowerCase() === "access-control-allow-origin"
        );
        if (!existingAcaoKey) {
          responseHeaders["Access-Control-Allow-Origin"] = ["*"];
        } else {
          const currentVal = String(responseHeaders[existingAcaoKey]?.[0] || "");
          if (currentVal !== "*" && currentVal !== APP_ORIGIN && currentVal !== reqOrigin) {
            responseHeaders[existingAcaoKey] = ["*"];
          }
        }
        const existingHeadersKey = Object.keys(responseHeaders).find(
          (k) => k.toLowerCase() === "access-control-allow-headers"
        );
        if (!existingHeadersKey) {
          responseHeaders["Access-Control-Allow-Headers"] = ["*"];
        }
        const existingMethodsKey = Object.keys(responseHeaders).find(
          (k) => k.toLowerCase() === "access-control-allow-methods"
        );
        if (!existingMethodsKey) {
          responseHeaders["Access-Control-Allow-Methods"] = [
            "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          ];
        }
        callback({ responseHeaders });
      }
    );

    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

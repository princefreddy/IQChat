const { app, BrowserWindow, protocol, session, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_SCHEME = "app";
const APP_HOST = "homichat";
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const API_URL = process.env.HOMICHAT_API_URL || "https://iqchat-backend.onrender.com";

// Register app://homichat as a standard, secure origin before app is ready.
// This preserves localStorage across restarts and enables microphone (getUserMedia) & clipboard APIs.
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

  // Prevent directory traversal outside rendererRoot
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

  // Return null for missing static/RSC assets with an explicit extension so Next.js handles 404 properly
  if (path.extname(directCandidate)) {
    return null;
  }

  const rootIndex = path.join(rendererRoot, "index.html");
  return isExistingFile(rootIndex) ? rootIndex : null;
}

let mainWindow = null;

function getWindowIconPath() {
  const icoPath = path.join(__dirname, "..", "build", "icon.ico");
  if (isExistingFile(icoPath)) return icoPath;
  const pngPath = path.join(__dirname, "..", "build", "icon.png");
  if (isExistingFile(pngPath)) return pngPath;
  return undefined;
}

function createMainWindow() {
  Menu.setApplicationMenu(null);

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

  // Open external HTTP(S) links in the user's default system browser instead of spawning Electron popups
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    const devUrl = process.env.HOMICHAT_DEV_URL;
    const isInternal =
      url.startsWith(APP_ORIGIN) || (devUrl && url.startsWith(devUrl));
    if (!isInternal && (url.startsWith("http://") || url.startsWith("https://"))) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  const devUrl = process.env.HOMICHAT_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadURL(`${APP_ORIGIN}/`);
  }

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

    // Grant microphone (voice messages), notifications, and clipboard permissions to HomiChat UI
    const allowedPermissions = new Set([
      "media",
      "audioCapture",
      "notifications",
      "clipboard-read",
      "clipboard-sanitized-write",
    ]);

    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      const reqUrl = webContents?.getURL() || "";
      const isTrusted =
        reqUrl.startsWith(APP_ORIGIN) ||
        (process.env.HOMICHAT_DEV_URL && reqUrl.startsWith(process.env.HOMICHAT_DEV_URL));
      callback(Boolean(isTrusted && allowedPermissions.has(permission)));
    });

    // Ensure CORS headers allow app://homichat against the online API even before backend redeploys
    const apiOriginPattern = `${API_URL.replace(/\/+$/, "")}/*`;
    session.defaultSession.webRequest.onHeadersReceived(
      { urls: [apiOriginPattern] },
      (details, callback) => {
        const responseHeaders = { ...(details.responseHeaders || {}) };
        const existingAcaoKey = Object.keys(responseHeaders).find(
          (k) => k.toLowerCase() === "access-control-allow-origin"
        );
        if (!existingAcaoKey) {
          responseHeaders["Access-Control-Allow-Origin"] = [APP_ORIGIN];
        } else {
          const currentVal = String(responseHeaders[existingAcaoKey]?.[0] || "");
          if (currentVal !== "*" && currentVal !== APP_ORIGIN) {
            responseHeaders[existingAcaoKey] = [APP_ORIGIN];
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

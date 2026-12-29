const { contextBridge, ipcRenderer } = require("electron");

const apiUrl = process.env.HOMICHAT_API_URL || "https://iqchat-backend.onrender.com";

contextBridge.exposeInMainWorld("homichatDesktop", {
  isDesktop: true,
  platform: process.platform,
  appVersion: "1.2.0",
  apiUrl,
  syncAuth: (rawAuthJson) => {
    ipcRenderer.send("homichat:sync-auth", rawAuthJson || null);
  },
});

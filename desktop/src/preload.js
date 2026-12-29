const { contextBridge } = require("electron");

const apiUrl = process.env.HOMICHAT_API_URL || "https://iqchat-backend.onrender.com";

contextBridge.exposeInMainWorld("homichatDesktop", {
  isDesktop: true,
  platform: process.platform,
  appVersion: "1.1.0",
  apiUrl,
});

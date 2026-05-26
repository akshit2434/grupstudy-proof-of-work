const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("grupstudyDesktop", {
  openFullRoom: () => ipcRenderer.invoke("grupstudy:open-full-room"),
  openPopout: () => ipcRenderer.invoke("grupstudy:open-popout"),
  moveCompanionBy: (delta) => ipcRenderer.invoke("grupstudy:move-companion-by", delta),
  setCompanionControlsOpen: (open) => ipcRenderer.invoke("grupstudy:set-companion-controls-open", open),
  setCompanionEnabled: (enabled) => ipcRenderer.invoke("grupstudy:set-companion-enabled", enabled),
  setCompanionHideApp: (enabled) => ipcRenderer.invoke("grupstudy:set-companion-hide-app", enabled),
  setCompanionInputPassthrough: (passthrough) => ipcRenderer.invoke("grupstudy:set-companion-input-passthrough", passthrough),
  setCompanionRoomActive: (active) => ipcRenderer.invoke("grupstudy:set-companion-room-active", active),
  onCompanionCloseControls: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("grupstudy:companion-close-controls", listener);
    return () => ipcRenderer.removeListener("grupstudy:companion-close-controls", listener);
  },
  platform: process.platform,
});

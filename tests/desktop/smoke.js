const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { _electron: electron } = require("playwright");

const root = path.resolve(__dirname, "..", "..");

function packagedExecutablePath() {
  if (process.env.GRUPSTUDY_DESKTOP_EXECUTABLE) return process.env.GRUPSTUDY_DESKTOP_EXECUTABLE;
  if (!process.argv.includes("--packaged")) return "";

  const candidates = [
    path.join(root, "release", "mac-arm64", "grupstudy.app", "Contents", "MacOS", "grupstudy"),
    path.join(root, "release", "mac", "grupstudy.app", "Contents", "MacOS", "grupstudy"),
    path.join(root, "release", "win-unpacked", "grupstudy.exe"),
    path.join(root, "release", "linux-unpacked", "grupstudy"),
  ];
  const executablePath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!executablePath) {
    throw new Error(`Packaged desktop executable not found. Checked: ${candidates.join(", ")}`);
  }
  return executablePath;
}

async function main() {
  const executablePath = packagedExecutablePath();
  const electronApp = await electron.launch(
    executablePath
      ? { executablePath }
      : {
          args: [path.join(root, "apps", "desktop", "electron", "main.js")],
          env: {
            ...process.env,
            GRUPSTUDY_DESKTOP_STATIC: "1",
            GRUPSTUDY_DESKTOP_STATIC_ROOT: path.join(root, "apps", "desktop", "renderer", "out"),
            GRUPSTUDY_OPEN_POPOUT: "0",
          },
        },
  );

  try {
    const mainWindow = await electronApp.firstWindow();
    mainWindow.setDefaultTimeout(20000);
    mainWindow.setDefaultNavigationTimeout(20000);
    mainWindow.on("dialog", async (dialog) => {
      try {
        await dialog.dismiss();
      } catch {
        // The dialog may already be closed by Electron while Playwright is handling it.
      }
    });
    await mainWindow.waitForLoadState("domcontentloaded");
    await mainWindow.getByText("Choose your name").first().waitFor({ timeout: 15000 });
    assert.match(mainWindow.url(), /\/desktop\/?(index\.html)?$/);

    const bridgeKeys = await mainWindow.evaluate(() => Object.keys(window.grupstudyDesktop ?? {}).sort());
    assert.deepEqual(bridgeKeys, ["moveCompanionBy", "onCompanionCloseControls", "openFullRoom", "openPopout", "platform", "setCompanionControlsOpen", "setCompanionEnabled", "setCompanionHideApp", "setCompanionInputPassthrough", "setCompanionRoomActive"]);

    const rendererGlobals = await mainWindow.evaluate(() => ({
      process: typeof window.process,
      require: typeof window.require,
    }));
    assert.deepEqual(rendererGlobals, { process: "undefined", require: "undefined" });

    await mainWindow.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await mainWindow.reload({ waitUntil: "domcontentloaded" });
    await mainWindow.getByRole("button", { name: /^enter your room$/i }).waitFor({ timeout: 15000 });
    await mainWindow.getByText("Choose your name").waitFor({ timeout: 15000 });
    await mainWindow.getByRole("textbox").first().waitFor({ timeout: 15000 });

    const companionHiddenWithoutRoom = await electronApp.evaluate(({ BrowserWindow }) => {
      const companion = BrowserWindow.getAllWindows().find((window) => window.getTitle().toLowerCase().includes("avatar"));
      return !companion || !companion.isVisible();
    });
    assert.equal(companionHiddenWithoutRoom, true);

    const popoutPromise = electronApp.waitForEvent("window", { timeout: 20000 });
    await mainWindow.evaluate(() => window.grupstudyDesktop.openPopout());
    const popoutWindow = await popoutPromise;
    await popoutWindow.waitForLoadState("domcontentloaded");
    await popoutWindow.getByRole("button", { name: "Open full room" }).waitFor({ timeout: 15000 });
    assert.match(await popoutWindow.title(), /grupstudy companion/i);

    const popoutIsAlwaysOnTop = await electronApp.evaluate(({ BrowserWindow }) => {
      const popout = BrowserWindow.getAllWindows().find((window) => window.getTitle().toLowerCase().includes("companion"));
      return popout?.isAlwaysOnTop() ?? false;
    });
    assert.equal(popoutIsAlwaysOnTop, true);
  } finally {
    await electronApp.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

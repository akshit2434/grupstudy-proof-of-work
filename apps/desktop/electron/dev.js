const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const rendererRoot = path.join(repoRoot, "apps", "desktop", "renderer");
const port = process.env.PORT || "3000";
const appUrl = process.env.GRUPSTUDY_DESKTOP_URL || `http://127.0.0.1:${port}`;
const isWindows = process.platform === "win32";

function bin(name) {
  return path.join(repoRoot, "node_modules", ".bin", isWindows ? `${name}.cmd` : name);
}

function waitForUrl(url, timeoutMs = 45000) {
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const check = () => {
      const request = http.get(url, (response) => {
        response.resume();
        resolve();
      });

      request.on("error", () => {
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
          return;
        }

        setTimeout(check, 500);
      });
    };

    check();
  });
}

function spawnProcess(command, args, env = {}) {
  return spawn(command, args, {
    cwd: env.GRUPSTUDY_DESKTOP_APP_CWD || repoRoot,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
}

const next = spawnProcess(bin("next"), ["dev", "-p", port], { GRUPSTUDY_DESKTOP_APP_CWD: rendererRoot });
let electron;

waitForUrl(appUrl)
  .then(() => {
    electron = spawnProcess(bin("electron"), ["apps/desktop/electron/main.js"], {
      GRUPSTUDY_DESKTOP_URL: appUrl,
      GRUPSTUDY_OPEN_POPOUT: process.env.GRUPSTUDY_OPEN_POPOUT || "1",
    });

    electron.on("exit", (code) => {
      next.kill();
      process.exit(code ?? 0);
    });
  })
  .catch((error) => {
    console.error(error.message);
    next.kill();
    process.exit(1);
  });

process.on("SIGINT", () => {
  if (electron) electron.kill();
  next.kill();
  process.exit(0);
});

process.on("SIGTERM", () => {
  if (electron) electron.kill();
  next.kill();
  process.exit(0);
});

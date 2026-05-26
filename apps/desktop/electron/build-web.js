const path = require("node:path");
const { spawn } = require("node:child_process");

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const rendererRoot = path.join(repoRoot, "apps", "desktop", "renderer");
const isWindows = process.platform === "win32";
const nextBin = path.join(repoRoot, "node_modules", ".bin", isWindows ? "next.cmd" : "next");

const build = spawn(nextBin, ["build"], {
  cwd: rendererRoot,
  env: {
    ...process.env,
  },
  stdio: "inherit",
});

build.on("exit", (code) => {
  process.exit(code ?? 0);
});

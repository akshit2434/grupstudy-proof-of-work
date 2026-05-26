import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const repoRoot = path.join(__dirname, "../..");

if (!process.env.VERCEL) {
  const envPath = path.join(repoRoot, ".env.local");

  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)\s*$/);
      if (!match || process.env[match[1]] !== undefined) continue;

      process.env[match[1]] = match[2].replace(/\s+#.*$/, "").replace(/^['"]|['"]$/g, "");
    }
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: repoRoot,
};

export default nextConfig;

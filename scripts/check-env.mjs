#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");

function parseArgs(argv) {
  const args = new Map();
  for (const arg of argv) {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    if (match) args.set(match[1], match[2]);
  }
  return args;
}

function loadEnvFile(filename) {
  const envPath = path.join(repoRoot, filename);
  if (!existsSync(envPath)) return {};

  const values = {};
  for (const rawLine of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;

    const value = match[2].replace(/\s+#.*$/, "").replace(/^['"]|['"]$/g, "");
    values[match[1]] = value;
  }
  return values;
}

function mergedEnvFor(target) {
  const fileValues =
    target === "vercel-production-local"
      ? loadEnvFile(".vercel/.env.production.local")
      : target === "local" || target === "vercel-development"
        ? loadEnvFile(".env.local")
        : {};

  return { ...fileValues, ...process.env };
}

function inferTarget(args) {
  const explicit = args.get("target");
  if (explicit) return explicit;

  if (process.env.VERCEL_ENV === "production") return "vercel-production";
  if (process.env.VERCEL_ENV === "preview") return "vercel-preview";
  if (process.env.VERCEL_ENV === "development") return "vercel-development";
  return "local";
}

function deploymentFromUrl(value, expectedSuffix) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname.endsWith(expectedSuffix)) {
      return null;
    }
    return url.hostname.slice(0, -expectedSuffix.length);
  } catch {
    return null;
  }
}

function deploymentFromConvexDeployment(value) {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.includes(":") ? trimmed.split(":").at(-1)?.trim() : trimmed;
}

function fail(messages) {
  console.error("Environment check failed:");
  for (const message of messages) console.error(`- ${message}`);
  process.exit(1);
}

const args = parseArgs(process.argv.slice(2));
const target = inferTarget(args);
const env = mergedEnvFor(target);
const errors = [];
const warnings = [];

const clientDeployment = deploymentFromUrl(env.NEXT_PUBLIC_CONVEX_URL, ".convex.cloud");
const siteDeployment = deploymentFromUrl(env.NEXT_PUBLIC_CONVEX_SITE_URL, ".convex.site");
const configuredDeployment = deploymentFromConvexDeployment(env.CONVEX_DEPLOYMENT);

if (!env.NEXT_PUBLIC_CONVEX_URL) {
  errors.push("NEXT_PUBLIC_CONVEX_URL is required for the website.");
} else if (!clientDeployment) {
  errors.push("NEXT_PUBLIC_CONVEX_URL must be an https://<deployment>.convex.cloud URL.");
}

if (!env.NEXT_PUBLIC_CONVEX_SITE_URL) {
  errors.push("NEXT_PUBLIC_CONVEX_SITE_URL is required for invite/auth site links.");
} else if (!siteDeployment) {
  errors.push("NEXT_PUBLIC_CONVEX_SITE_URL must be an https://<deployment>.convex.site URL.");
}

if (clientDeployment && siteDeployment && clientDeployment !== siteDeployment) {
  errors.push(
    `NEXT_PUBLIC_CONVEX_URL points at ${clientDeployment}, but NEXT_PUBLIC_CONVEX_SITE_URL points at ${siteDeployment}.`,
  );
}

if (configuredDeployment && clientDeployment && configuredDeployment !== clientDeployment) {
  errors.push(
    `CONVEX_DEPLOYMENT points at ${configuredDeployment}, but NEXT_PUBLIC_CONVEX_URL points at ${clientDeployment}.`,
  );
}

const activeDeployment = clientDeployment ?? siteDeployment ?? configuredDeployment;
if (target === "vercel-production" || target === "vercel-production-local") {
  const allowDemoDeployment = env.GRUPSTUDY_ALLOW_DEMO_CONVEX_PRODUCTION === "1";
  if (!activeDeployment) {
    errors.push("Production builds must provide a real Convex deployment.");
  } else if (allowDemoDeployment) {
    warnings.push("Production build is running against a demo Convex deployment by explicit override.");
  }
}

if (errors.length > 0) fail(errors);

console.log(`Environment check passed for ${target} using Convex deployment ${activeDeployment}.`);
for (const warning of warnings) console.warn(`Warning: ${warning}`);

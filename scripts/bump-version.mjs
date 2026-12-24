#!/usr/bin/env node
/**
 * KyanFocus Monorepo Version Synchronizer
 * Usage:
 *   node scripts/bump-version.mjs 1.0.1
 *   node scripts/bump-version.mjs 1.0.1 --dry-run
 *   node scripts/bump-version.mjs 1.0.1 --version-code 10001
 *
 * Syncs version across:
 *   1. package.json
 *   2. apps/desktop/package.json (when present)
 *   3. apps/desktop/src-tauri/tauri.conf.json (when present)
 *   4. apps/desktop/src-tauri/Cargo.toml (when present)
 *   5. apps/android/app/build.gradle.kts (versionName + versionCode, when present)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const newVersion = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const explicitCodeIdx = args.indexOf('--version-code');
const explicitVersionCode =
  explicitCodeIdx !== -1 && args[explicitCodeIdx + 1]
    ? Number.parseInt(args[explicitCodeIdx + 1], 10)
    : null;

const semverRegex = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;
if (!newVersion || !semverRegex.test(newVersion)) {
  console.error('Usage: node scripts/bump-version.mjs <major.minor.patch> [--version-code <int>] [--dry-run]');
  console.error('Example: node scripts/bump-version.mjs 1.0.1');
  process.exit(1);
}

const [, majorStr, minorStr, patchStr] = newVersion.match(semverRegex);
const computedVersionCode =
  explicitVersionCode ??
  Number(majorStr) * 10000 + Number(minorStr) * 100 + Number(patchStr);

if (!Number.isInteger(computedVersionCode) || computedVersionCode <= 0) {
  console.error(`Invalid Android versionCode: ${computedVersionCode}`);
  process.exit(1);
}

const results = [];

function updateFile(relPath, updater) {
  const fullPath = path.join(repoRoot, relPath);
  if (!fs.existsSync(fullPath)) {
    results.push({ file: relPath, status: 'skipped (not created yet)' });
    return;
  }
  const before = fs.readFileSync(fullPath, 'utf8');
  const after = updater(before);
  if (before === after) {
    results.push({ file: relPath, status: 'unchanged' });
    return;
  }
  if (!dryRun) {
    fs.writeFileSync(fullPath, after, 'utf8');
  }
  results.push({ file: relPath, status: dryRun ? 'would update' : 'updated' });
}

// 1. Root package.json
updateFile('package.json', (content) => {
  const pkg = JSON.parse(content);
  pkg.version = newVersion;
  return `${JSON.stringify(pkg, null, 2)}\n`;
});

// 2. Desktop package.json
updateFile('apps/desktop/package.json', (content) => {
  const pkg = JSON.parse(content);
  pkg.version = newVersion;
  return `${JSON.stringify(pkg, null, 2)}\n`;
});

// 3. Tauri tauri.conf.json
updateFile('apps/desktop/src-tauri/tauri.conf.json', (content) => {
  const conf = JSON.parse(content);
  conf.version = newVersion;
  return `${JSON.stringify(conf, null, 2)}\n`;
});

// 4. Tauri Cargo.toml ([package] version only)
updateFile('apps/desktop/src-tauri/Cargo.toml', (content) => {
  return content.replace(
    /(^\[package\][\s\S]*?^version\s*=\s*")([^"]+)(")/m,
    `$1${newVersion}$3`
  );
});

// 4.5 Desktop OTA displayed version constant
updateFile('apps/desktop/src/lib/otaUpdater.ts', (content) => {
  return content.replace(
    /(export const APP_CURRENT_VERSION = ')([^']+)(')/,
    `$1${newVersion}$3`
  );
});

// 5. Android app/build.gradle.kts (versionCode & versionName)
updateFile('apps/android/app/build.gradle.kts', (content) => {
  let next = content.replace(
    /(versionCode\s*=\s*)(\d+)/,
    `$1${computedVersionCode}`
  );
  next = next.replace(
    /(versionName\s*=\s*")([^"]+)(")/,
    `$1${newVersion}$3`
  );
  return next;
});

console.log(`\nKyanFocus Version Bump → v${newVersion} (Android versionCode: ${computedVersionCode})${dryRun ? ' [DRY RUN]' : ''}`);
for (const r of results) {
  console.log(`  - ${r.file.padEnd(42)} ${r.status}`);
}

console.log('\nNext release commands (Conventional Commits):');
console.log(`  git add -A`);
console.log(`  git commit -m "chore(release): bump version to v${newVersion}"`);
console.log(`  git tag -a v${newVersion} -m "Release v${newVersion}"`);
console.log(`  git push origin main --follow-tags\n`);

/**
 * Gilded Horizon — Contest Submission Builder (Node 22+, stdlib only).
 * Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output),
 * enforces contest file/byte caps, and emits dossier.json via ./vendor/makefun-game.ts.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const MAX_TEXT_BYTES = 163840;
const MAX_SCREENSHOTS = 4;
const MAX_SCREENSHOT_BYTES = 262144;
const MAX_GAME_FILES = 993;
const MAX_GAME_BYTES = 50331648;

const SCREENSHOT_ORDER = ['cover', 'course', 'menu', 'results'];
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg']);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CopyStats {
  files: number;
  bytes: number;
}

function copyGameTree(srcDir: string, destDir: string, stats: CopyStats): void {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copyGameTree(srcPath, destPath, stats);
    } else if (entry.isFile()) {
      const stat = fs.statSync(srcPath);
      stats.files += 1;
      stats.bytes += stat.size;

      if (stats.files > MAX_GAME_FILES) {
        throw new Error(`Game file limit exceeded: ${stats.files} > ${MAX_GAME_FILES}`);
      }
      if (stats.bytes > MAX_GAME_BYTES) {
        throw new Error(`Game byte limit exceeded: ${stats.bytes} > ${MAX_GAME_BYTES}`);
      }

      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function rankScreenshotName(filename: string): number {
  const base = path.parse(filename).name.toLowerCase();
  const idx = SCREENSHOT_ORDER.indexOf(base);
  return idx === -1 ? SCREENSHOT_ORDER.length : idx;
}

function copyScreenshots(srcDir: string, destDir: string): string[] {
  fs.mkdirSync(destDir, { recursive: true });
  if (!fs.existsSync(srcDir)) return [];

  const candidates = fs
    .readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_EXTS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => {
      const rankDiff = rankScreenshotName(a) - rankScreenshotName(b);
      return rankDiff !== 0 ? rankDiff : a.localeCompare(b);
    })
    .slice(0, MAX_SCREENSHOTS);

  const copied: string[] = [];
  for (const name of candidates) {
    const srcPath = path.join(srcDir, name);
    const stat = fs.statSync(srcPath);
    if (stat.size > MAX_SCREENSHOT_BYTES) {
      throw new Error(`Screenshot ${name} exceeds ${MAX_SCREENSHOT_BYTES} bytes (${stat.size} bytes)`);
    }
    const destPath = path.join(destDir, name);
    fs.copyFileSync(srcPath, destPath);
    copied.push(destPath);
  }
  return copied;
}

async function main(): Promise<void> {
  const rootDir = __dirname;
  const outputDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
  const srcGameDir = path.join(rootDir, 'game');
  const srcScreenshotsDir = path.join(rootDir, 'screenshots');
  const outGameDir = path.join(outputDir, 'game');
  const outScreenshotsDir = path.join(outputDir, 'screenshots');

  if (!fs.existsSync(srcGameDir)) {
    throw new Error(`Missing game/ directory at ${srcGameDir}`);
  }

  fs.mkdirSync(outputDir, { recursive: true });

  const gameStats: CopyStats = { files: 0, bytes: 0 };
  copyGameTree(srcGameDir, outGameDir, gameStats);
  const copiedShots = copyScreenshots(srcScreenshotsDir, outScreenshotsDir);

  const dossierBytes = buildDossier(outputDir, {
    text_max_bytes: MAX_TEXT_BYTES,
    screenshots: {
      max: MAX_SCREENSHOTS,
      max_bytes: MAX_SCREENSHOT_BYTES,
    },
    game_max_files: MAX_GAME_FILES,
    game_max_bytes: MAX_GAME_BYTES,
  });

  const dossierPath = path.join(outputDir, 'dossier.json');
  fs.writeFileSync(dossierPath, dossierBytes);

  console.log(
    `Gilded Horizon packaged to ${outputDir}: ${gameStats.files} game files (${gameStats.bytes} bytes), ${copiedShots.length} screenshots, dossier.json (${dossierBytes.byteLength} bytes).`
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

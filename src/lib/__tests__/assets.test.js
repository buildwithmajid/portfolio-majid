import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../../../public');

const REQUIRED_ASSETS = [
  { rel: 'images/hero-bg-2k.webp', maxBytes: 560 * 1024 },
  { rel: 'images/hero-bg-mobile.webp', maxBytes: 210 * 1024 },
  { rel: 'images/hero-subject-2k.webp', maxBytes: 560 * 1024 },
  { rel: 'images/hero-subject-mobile.webp', maxBytes: 210 * 1024 },
  { rel: 'images/hero-depth.webp', maxBytes: 190 * 1024 },
  { rel: 'images/studio-craft-2k.webp', maxBytes: 460 * 1024 },
  { rel: 'images/studio-craft-mobile.webp', maxBytes: 210 * 1024 },
  { rel: 'media/ambient-finale.mp4', maxBytes: 1550 * 1024 },
  { rel: 'media/hall-backdrop.mp4', maxBytes: 1550 * 1024 },
  { rel: 'textures/studio_gallery_1k.hdr', maxBytes: 1850 * 1024 },
  { rel: 'textures/floor-normal.webp', maxBytes: 260 * 1024 },
  { rel: 'textures/floor-roughness.webp', maxBytes: 220 * 1024 },
];

test('Atelier Cinema v2 optimized assets exist and stay within byte budgets', () => {
  for (const item of REQUIRED_ASSETS) {
    const fullPath = path.join(PUBLIC_DIR, item.rel);
    assert.equal(fs.existsSync(fullPath), true, `Missing required asset: ${item.rel}`);
    const stat = fs.statSync(fullPath);
    assert.equal(stat.size > 1024, true, `Asset looks empty/corrupt (${stat.size}B): ${item.rel}`);
    assert.equal(
      stat.size <= item.maxBytes,
      true,
      `Asset ${item.rel} exceeds byte budget: ${Math.round(stat.size / 1024)}KB > ${Math.round(item.maxBytes / 1024)}KB`
    );
  }
});

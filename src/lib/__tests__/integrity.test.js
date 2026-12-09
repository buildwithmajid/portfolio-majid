import test from 'node:test';
import assert from 'node:assert/strict';
import { safeExternalUrl, safeMediaUrl } from '../safeUrl.js';
import { CONTENT } from '../../data/content.js';

const BANNED_BUZZWORDS = [
  'passionate',
  'results-driven',
  'leverage',
  'leveraging',
  'spearheaded',
  'delve',
  'seamless',
  'cutting-edge',
  'robust',
  'foster',
  'elevate',
  'innovative',
  'dynamic',
  'game-changer',
  'tapestry',
  'bridging the gap',
  'di era digital',
  'solusi terpercaya',
  'dirancang dengan presisi',
  'pengalaman tak terlupakan',
];

function collectStrings(value, out = []) {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectStrings(v, out);
  }
  return out;
}

function collectShapeKeys(value, prefix = '') {
  if (Array.isArray(value)) {
    return [`${prefix}[]=${value.length}`];
  }
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .flatMap((k) => collectShapeKeys(value[k], prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

test('safeExternalUrl accepts valid protocols and blocks unsafe schemes', () => {
  assert.equal(safeExternalUrl('https://kabarasa.com'), 'https://kabarasa.com');
  assert.equal(safeExternalUrl('mailto:muhammadabdulmajid474@gmail.com'), 'mailto:muhammadabdulmajid474@gmail.com');
  assert.equal(safeExternalUrl('javascript:alert(1)'), '#');
  assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), '#');
  assert.equal(safeExternalUrl('//evil.com/phish'), '#');
  assert.equal(safeExternalUrl(''), '#');
});

test('safeMediaUrl accepts safe local paths and https, rejects unsafe protocols', () => {
  assert.equal(safeMediaUrl('/images/kabarasa.webp'), '/images/kabarasa.webp');
  assert.equal(safeMediaUrl('https://example.com/img.webp'), 'https://example.com/img.webp');
  assert.equal(safeMediaUrl('//evil.com/x.png'), '');
  assert.equal(safeMediaUrl('javascript:alert(1)'), '');
});

test('CONTENT obeys zero em-dash, zero banned buzzwords, and strict factual constraints', () => {
  for (const lang of ['en', 'id']) {
    const strings = collectStrings(CONTENT[lang]);
    for (const str of strings) {
      assert.equal(str.includes('\u2014'), false, `Found em-dash in ${lang}: ${str}`);
      const lower = str.toLowerCase();
      for (const banned of BANNED_BUZZWORDS) {
        assert.equal(lower.includes(banned), false, `Found banned word "${banned}" in ${lang}: ${str}`);
      }
      assert.equal(lower.includes('wakabid'), false, `Al Muharrik Wakabid must not appear in ${lang}: ${str}`);
    }
    assert.equal(CONTENT[lang].projects.length, 6);
    for (const project of CONTENT[lang].projects) {
      assert.equal(safeMediaUrl(project.image).startsWith('/images/'), true, `Invalid image on ${project.id}`);
      if (project.liveUrl) {
        assert.notEqual(safeExternalUrl(project.liveUrl), '#', `Invalid liveUrl on ${project.id}`);
      }
      if (project.repoUrl) {
        assert.notEqual(safeExternalUrl(project.repoUrl), '#', `Invalid repoUrl on ${project.id}`);
      }
    }
  }
});

test('CONTENT.en and CONTENT.id share identical structural keys', () => {
  assert.deepEqual(collectShapeKeys(CONTENT.en), collectShapeKeys(CONTENT.id));
});

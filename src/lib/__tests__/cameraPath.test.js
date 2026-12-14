import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_MOODS,
  getProjectMood,
  sampleGalleryCamera,
} from '../cameraPath.js';

test('getProjectMood returns curated luxury mood palettes for all 6 projects and safe fallback', () => {
  const expectedIds = [
    'kabarasa',
    'pantai-moris',
    'efgraphy',
    'studymate',
    'teduhhr',
    'sadewa-ai',
  ];
  for (const id of expectedIds) {
    const mood = getProjectMood(id);
    assert.equal(Boolean(PROJECT_MOODS[id]), true, `Missing PROJECT_MOODS entry for ${id}`);
    assert.match(mood.accent, /^#[0-9A-Fa-f]{6}$/);
    assert.match(mood.wallTint, /^#[0-9A-Fa-f]{6}$/);
    assert.match(mood.lightHex, /^#[0-9A-Fa-f]{6}$/);
  }
  const fallback = getProjectMood('unknown-id');
  assert.match(fallback.accent, /^#[0-9A-Fa-f]{6}$/);
});

test('sampleGalleryCamera flies continuously from Atrium through Glass Gates into Cinema Hall and Sanctuary', () => {
  const s1 = sampleGalleryCamera({
    heroProgress: 0,
    worksProgress: 0,
    closingProgress: 0,
    activeChapter: 1,
    worksPinnedActive: false,
  });
  const midFlight = sampleGalleryCamera({
    heroProgress: 0.55,
    worksProgress: 0,
    closingProgress: 0,
    activeChapter: 1,
    worksPinnedActive: false,
  });
  const hallStart = sampleGalleryCamera({
    heroProgress: 1,
    worksProgress: 0,
    closingProgress: 0,
    activeChapter: 2,
    worksPinnedActive: true,
  });
  const hallEnd = sampleGalleryCamera({
    heroProgress: 1,
    worksProgress: 1,
    closingProgress: 0,
    activeChapter: 2,
    worksPinnedActive: true,
  });
  const sanctuary = sampleGalleryCamera({
    heroProgress: 1,
    worksProgress: 1,
    closingProgress: 0.85,
    activeChapter: 5,
    worksPinnedActive: false,
  });

  // All vectors must remain finite
  for (const frame of [s1, midFlight, hallStart, hallEnd, sanctuary]) {
    assert.equal(frame.position.every(Number.isFinite), true);
    assert.equal(frame.lookAt.every(Number.isFinite), true);
    assert.equal(Number.isFinite(frame.fov) && frame.fov > 25 && frame.fov < 65, true);
  }

  // Forward Z camera flight progression: Atrium (~8.2) -> Mid-flight -> Cinema Hall (~ -1.6) -> Sanctuary (< -12)
  assert.equal(s1.position[2] > 7.4, true);
  assert.equal(midFlight.position[2] < s1.position[2] && midFlight.position[2] > hallStart.position[2], true);
  assert.equal(hallStart.position[2] < -0.5 && hallStart.position[2] > -3.5, true);
  assert.equal(hallEnd.position[0] !== hallStart.position[0], true);
  assert.equal(sanctuary.position[2] < -12.5, true);
});

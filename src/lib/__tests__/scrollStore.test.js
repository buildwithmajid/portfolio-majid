import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scrollStore,
  clampReelIndex,
  computeChapterFromProgress,
  dampValue,
  setFilteredProjectCount,
} from '../scrollStore.js';

test('clampReelIndex clamps indices cleanly across filter resizes and edge bounds', () => {
  assert.equal(clampReelIndex(4, 6), 4);
  assert.equal(clampReelIndex(5, 2), 1);
  assert.equal(clampReelIndex(-3, 4), 0);
  assert.equal(clampReelIndex(2, 0), 0);
  assert.equal(clampReelIndex(Number.NaN, 3), 0);
});

test('computeChapterFromProgress maps normalized scroll bands to acts 1 through 5', () => {
  assert.equal(computeChapterFromProgress(0.0), 1);
  assert.equal(computeChapterFromProgress(0.15), 1);
  assert.equal(computeChapterFromProgress(0.28), 2);
  assert.equal(computeChapterFromProgress(0.56), 3);
  assert.equal(computeChapterFromProgress(0.78), 4);
  assert.equal(computeChapterFromProgress(0.95), 5);
});

test('dampValue smoothly converges toward target without overshoot', () => {
  const step1 = dampValue(0, 1, 8, 0.016);
  assert.equal(step1 > 0 && step1 < 1, true);
  assert.equal(dampValue(0.5, 1, 8, 0), 0.5);
  const bigDt = dampValue(0, 1, 8, 5);
  assert.equal(bigDt > 0.8 && bigDt <= 1, true);
});

test('setFilteredProjectCount clamps activeProjectIndex and resets out-of-bounds hover', () => {
  scrollStore.activeProjectIndex = 5;
  scrollStore.hoveredProjectIndex = 4;
  setFilteredProjectCount(2);
  assert.equal(scrollStore.filteredCount, 2);
  assert.equal(scrollStore.activeProjectIndex, 1);
  assert.equal(scrollStore.hoveredProjectIndex, -1);

  setFilteredProjectCount(6);
  assert.equal(scrollStore.filteredCount, 6);
  assert.equal(scrollStore.activeProjectIndex, 1);
});

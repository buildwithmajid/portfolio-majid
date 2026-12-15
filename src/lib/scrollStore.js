/**
 * Zero-rerender mutable store shared across Lenis, GSAP ScrollTrigger,
 * and Three.js useFrame() at 60fps.
 */
export const scrollStore = {
  progress: 0,
  velocity: 0,
  heroProgress: 0,
  worksProgress: 0,
  craftProgress: 0,
  closingProgress: 0,
  mouseX: 0,
  mouseY: 0,
  targetMouseX: 0,
  targetMouseY: 0,
  activeChapter: 1,
  activeProjectIndex: 0,
  hoveredProjectIndex: -1,
  filteredCount: 6,
  webglActive: true,
  webglFailed: false,
  isDrawerOpen: false,
  worksPinnedActive: false,
  theme: 'dark',
  themeTarget: 0,
  themeMix: 0,
  agentTourActive: false,
};

export function clampReelIndex(index, count) {
  if (!Number.isFinite(count) || count <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.floor(count) - 1, Math.round(index)));
}

export function computeChapterFromProgress(progress) {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  if (p < 0.2) return 1;
  if (p < 0.5) return 2;
  if (p < 0.72) return 3;
  if (p < 0.88) return 4;
  return 5;
}

export function dampValue(current, target, lambda, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return current;
  const clampedDt = Math.min(dt, 0.25);
  const factor = 1 - Math.exp(-lambda * clampedDt);
  return current + (target - current) * factor;
}

export function setFilteredProjectCount(count) {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  scrollStore.filteredCount = safeCount;
  scrollStore.activeProjectIndex = clampReelIndex(scrollStore.activeProjectIndex, safeCount);
  if (scrollStore.hoveredProjectIndex >= safeCount) {
    scrollStore.hoveredProjectIndex = -1;
  }
}

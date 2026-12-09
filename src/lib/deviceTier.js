let cachedTier = null;

export function detectDeviceTier() {
  if (cachedTier) return cachedTier;
  if (typeof window === 'undefined') {
    return { lowEnd: false, dpr: [1, 1.5], reducedMotion: false, isTouch: false };
  }

  const nav = window.navigator || {};
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
  const saveData = Boolean(conn && conn.saveData);
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
  const memory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;
  const smallViewport = window.innerWidth < 768;
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowEnd = saveData || cores <= 4 || memory <= 4 || smallViewport;

  cachedTier = {
    lowEnd,
    dpr: lowEnd ? [1, 1.25] : [1, 1.65],
    reducedMotion,
    isTouch,
  };
  return cachedTier;
}

let cachedTier = null;

export function detectDeviceTier() {
  if (cachedTier) return cachedTier;
  if (typeof window === 'undefined') {
    return {
      lowEnd: false,
      isMobile: false,
      dpr: [1, 1.5],
      reducedMotion: false,
      isTouch: false,
      canPinCinema: true,
      canPlayAmbientVideo: true,
    };
  }

  const nav = window.navigator || {};
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
  const saveData = Boolean(conn && conn.saveData);
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
  const memory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;
  const isMobile = window.innerWidth < 1024;
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
  const isTouch = window.matchMedia('(pointer: coarse)').matches && !hasFinePointer;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowEnd = saveData || cores <= 4 || memory <= 4 || window.innerWidth < 768;

  cachedTier = {
    lowEnd,
    isMobile,
    dpr: lowEnd ? [1, 1.15] : [1, Math.min(window.devicePixelRatio || 1.25, 1.5)],
    reducedMotion,
    isTouch,
    // Keep 3D Architectural Gallery enabled on desktop even when Windows "Animation effects"
    // (MinAnimate=0 -> prefers-reduced-motion) is turned off; calm idle sway instead of killing WebGL.
    canPinCinema: !isMobile && !isTouch,
    canPlayAmbientVideo: !saveData && (!lowEnd || !isMobile),
  };
  return cachedTier;
}

export function resetDeviceTierCache() {
  cachedTier = null;
}

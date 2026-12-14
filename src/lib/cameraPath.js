/**
 * Pure One-Shot 3D Architectural Gallery Camera Spline & 6-Mood Lighting System.
 * Zero React/DOM dependencies so unit tests and Three.js useFrame() share exact math.
 */

export const PROJECT_MOODS = {
  kabarasa: {
    accent: '#E8B866',
    wallTint: '#593A14',
    lightHex: '#F2C172',
  },
  'pantai-moris': {
    accent: '#38C8E0',
    wallTint: '#0D4A5E',
    lightHex: '#48D4EC',
  },
  efgraphy: {
    accent: '#CBD5E1',
    wallTint: '#2C3440',
    lightHex: '#DDE5EE',
  },
  studymate: {
    accent: '#5E8EFF',
    wallTint: '#152E6E',
    lightHex: '#76A2FF',
  },
  teduhhr: {
    accent: '#E88454',
    wallTint: '#592412',
    lightHex: '#F29768',
  },
  'sadewa-ai': {
    accent: '#36D6A6',
    wallTint: '#0D4F3C',
    lightHex: '#4CE0B4',
  },
};

const DEFAULT_MOOD = PROJECT_MOODS.kabarasa;

export function getProjectMood(projectId) {
  return (projectId && PROJECT_MOODS[projectId]) || DEFAULT_MOOD;
}

function clamp01(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Evaluates a cubic Bezier curve through 4 3D control points.
 */
function cubicBezier3(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
    uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
  ];
}

/**
 * Maps current scroll chapter & progress directly to continuous 3D camera choreography:
 * - Station 1 (Atrium): z = +8.20 facing Majid's 4K portrait installation at z = +2.6
 * - Flight 1 -> 2: flies physically forward through the flanking glass corridor gates (z: +5.2..-3.4)
 * - Station 2 (Main Cinema Hall): arrives at z = -1.65 facing Curved 3D Project Screens (z = -7.0)
 *   and Triple-Bay Video Wall (z = -12.4), orbiting gently along X as worksProgress goes 0 -> 1
 * - Station 5 (Sanctuary Portal): glides to z = -14.2 -> -15.6 facing live ambient glass wall at z = -21.2
 */
export function sampleGalleryCamera({
  heroProgress = 0,
  worksProgress = 0,
  closingProgress = 0,
  activeChapter = 1,
  worksPinnedActive = false,
} = {}) {
  const h = clamp01(heroProgress);
  const w = clamp01(worksProgress);
  const c = clamp01(closingProgress);

  // Station 5: Sanctuary Closing Chamber (majestic pull-back showing flanking columns, golden portal & mirror floor)
  if (activeChapter === 5 || c > 0.08) {
    const t = smoothstep(c);
    const posZ = lerp(-12.6, -13.9, t);
    const posY = lerp(0.45, 0.16, t);
    const posX = lerp(-0.32, 0.0, t);
    return {
      position: [posX, posY, posZ],
      lookAt: [0, 0.18, -21.2],
      fov: lerp(44, 41, t),
    };
  }

  // Station 2: Main Cinema Hall (orbit subtly with worksProgress while keeping active card framed)
  if (worksPinnedActive || h >= 0.995) {
    const orbitAngle = (w - 0.5) * 0.22;
    const camX = Math.sin(orbitAngle) * 1.15;
    const camY = 0.22 + Math.cos(w * Math.PI) * 0.08;
    const camZ = -1.65 - Math.cos(orbitAngle) * 0.15;
    return {
      position: [camX, camY, camZ],
      lookAt: [camX * 0.28, 0.18, -7.8],
      fov: 40,
    };
  }

  // Station 1 -> Station 2: One-Shot Architectural Flight THROUGH Glass Corridor Gates
  const flightT = smoothstep(h);
  const position = cubicBezier3(
    [0.0, 0.18, 8.2],
    [0.35, 0.34, 5.1],
    [-0.28, 0.28, 1.4],
    [0.0, 0.22, -1.8],
    flightT
  );
  const lookAt = cubicBezier3(
    [0.0, 0.06, 2.4],
    [0.12, 0.12, -1.2],
    [-0.08, 0.18, -5.0],
    [0.0, 0.18, -7.8],
    flightT
  );
  const fov = lerp(37, 40, flightT);

  return { position, lookAt, fov };
}

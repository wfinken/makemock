const DEG = Math.PI / 180;

export const VIEWS = {
    front: { label: 'Front', yaw: 0, pitch: 0, roll: 0 },
    left: { label: 'Angled left', yaw: 32 * DEG, pitch: 8 * DEG, roll: 0 },
    right: { label: 'Angled right', yaw: -32 * DEG, pitch: 8 * DEG, roll: 0 },
    hero: { label: 'Tilted', yaw: -30 * DEG, pitch: 22 * DEG, roll: 20 * DEG },
    side: { label: 'Side', yaw: -78 * DEG, pitch: 0, roll: 0 },
    back: { label: 'Back', yaw: 205 * DEG, pitch: 8 * DEG, roll: 0 },
};

export const DEFAULTS = {
    color: '#e8763a',
    island: true,
    screenFit: 'cover', // 'cover' | 'contain' | 'stretch'
    screenBrightness: 1,
    screenRoughness: 0.1,
    reflections: 0.7,

    movementType: 'static', // 'static' | 'autoRotate' | 'bounceWiggle' | 'parallax'
    rotationSpeed: 0.8,
    bounceSpeed: 1.5,
    bounceHeight: 1.5,
    wiggleSpeed: 1,
    wiggleIntensity: 1,

    userInteraction: true,
    autoSnapBack: false,
    home: { yaw: -32 * DEG, pitch: 8 * DEG, roll: 0, zoom: 1 },
    perspective: 24, // vertical field of view, degrees

    backgroundType: 'gradient', // 'transparent' | 'solid' | 'gradient'
    backgroundColor: '#e9e6e3',
    backgroundGradientStart: '#ffd9bd',
    backgroundGradientEnd: '#f3a77c',
    backgroundGradientAngle: 160,
    aspectRatio: 'native',

    lightingPreset: 'studio',
    lightAngle: 0, // degrees
    lightIntensity: 1,
    shadowOpacity: 0.35,
    shadowSoftness: 0.5,
};

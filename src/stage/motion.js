const REST = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 };

/**
 * Offset from the resting pose at time `t` in seconds.
 * With `loop` set to a clip length, every frequency is snapped to a whole
 * number of cycles in that clip, so its last frame meets its first.
 */
export function motionPose(settings, t, pointer, loop = 0) {
    const rate = (radiansPerSecond) => {
        if (!loop) return radiansPerSecond;
        const cycle = (2 * Math.PI) / loop;
        return Math.max(1, Math.round(radiansPerSecond / cycle)) * cycle;
    };

    switch (settings.movementType) {
        case 'autoRotate':
            return { ...REST, yaw: t * rate(settings.rotationSpeed) };
        case 'bounceWiggle': {
            const { bounceSpeed, bounceHeight, wiggleSpeed, wiggleIntensity } = settings;
            return {
                x: 0,
                y: Math.sin(t * rate(bounceSpeed)) * bounceHeight * 2,
                pitch: Math.sin(t * rate(wiggleSpeed)) * 0.03 * wiggleIntensity,
                yaw: Math.sin(t * rate(wiggleSpeed * 0.8)) * 0.09 * wiggleIntensity,
                roll: Math.sin(t * rate(wiggleSpeed * 1.2)) * 0.025 * wiggleIntensity,
            };
        }
        case 'parallax': {
            // A clip has no cursor to follow, so it traces a slow circle.
            const x = loop ? Math.sin(t * rate(1)) * 0.7 : pointer.x;
            const y = loop ? Math.cos(t * rate(1)) * 0.5 : pointer.y;
            return { x: x * 3, y: y * 3, yaw: x * 0.42, pitch: -y * 0.24, roll: -x * 0.04 };
        }
        default:
            return REST;
    }
}

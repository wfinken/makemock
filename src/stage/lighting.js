import * as THREE from 'three';

// Each rig is a small set of emissive panels around the phone, baked into an
// environment map. Nothing is downloaded, so the lighting works offline and
// inside exported embeds.
//   sky:   [top, horizon, floor] colours of the surrounding dome
//   lamps: [x, y, z, width, height, colour, intensity]
export const RIGS = {
    studio: {
        label: 'Studio',
        sky: ['#e4e7ea', '#b4b8bd', '#77797d'],
        lamps: [
            [-9, 5, 6, 5, 11, '#ffffff', 7],
            [10, 2, 3, 2.4, 12, '#ffffff', 11],
            [0, 11, 2, 12, 5, '#ffffff', 6],
            [5, 4, -9, 9, 9, '#ffffff', 5],
            [-8, 2, -8, 4, 11, '#ffffff', 6],
        ],
    },
    contrast: {
        label: 'Contrast',
        sky: ['#4a4d52', '#2c2e32', '#151618'],
        lamps: [
            [-11, 1, 1, 1.6, 15, '#ffffff', 24],
            [11, 1, -1, 1.6, 15, '#ffffff', 24],
            [-3, 11, 5, 9, 2, '#ffffff', 9],
            [4, 5, -10, 7, 12, '#ffffff', 9],
            [-6, 2, 8, 3, 9, '#ffffff', 4],
        ],
    },
    daylight: {
        label: 'Daylight',
        sky: ['#8fb7ea', '#d8e4ee', '#7e8272'],
        lamps: [
            [6, 10, 6, 5, 5, '#fff6e2', 22],
            [-10, 4, 2, 7, 10, '#d3e6ff', 4],
            [-3, 7, -10, 8, 8, '#e6f0ff', 6],
        ],
    },
    sunset: {
        label: 'Sunset',
        sky: ['#5a4a78', '#d9825a', '#4b2c30'],
        lamps: [
            [-11, 1, 4, 6, 5, '#ff9a4d', 17],
            [10, 5, 0, 3, 11, '#b88cff', 7],
            [2, 11, 3, 9, 4, '#ffc9a3', 5],
            [6, 2, -10, 7, 6, '#ff8a5c', 9],
        ],
    },
    night: {
        label: 'Night',
        sky: ['#2a3560', '#28305a', '#10142a'],
        lamps: [
            [-10, 3, 2, 1.8, 13, '#6f9bff', 20],
            [10, 0, 1, 1.4, 12, '#ff6fae', 16],
            [0, 11, 0, 9, 1.6, '#a9c0ff', 8],
            [4, 4, -10, 8, 11, '#7f9dff', 9],
        ],
    },
};

export function bakeRig(renderer, name) {
    const rig = RIGS[name] ?? RIGS.studio;
    const scene = new THREE.Scene();

    const dome = new THREE.SphereGeometry(30, 32, 24);
    const [top, horizon, floor] = rig.sky.map((hex) => new THREE.Color(hex));
    const colors = [];
    const shade = new THREE.Color();
    for (let i = 0; i < dome.attributes.position.count; i++) {
        const height = dome.attributes.position.getY(i) / 30;
        shade.copy(horizon).lerp(height > 0 ? top : floor, Math.abs(height) ** 0.7);
        colors.push(shade.r, shade.g, shade.b);
    }
    dome.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

    for (const [x, y, z, width, height, color, intensity] of rig.lamps) {
        const lamp = new THREE.Mesh(
            new THREE.PlaneGeometry(width, height),
            new THREE.MeshBasicMaterial({
                color: new THREE.Color(color).multiplyScalar(intensity),
                side: THREE.DoubleSide,
            }),
        );
        lamp.position.set(x, y, z);
        lamp.lookAt(0, 0, 0);
        scene.add(lamp);
    }

    const generator = new THREE.PMREMGenerator(renderer);
    const target = generator.fromScene(scene, 0.012, 0.1, 100);
    generator.dispose();
    scene.traverse((node) => {
        node.geometry?.dispose();
        node.material?.dispose();
    });
    return target;
}

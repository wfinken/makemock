import * as THREE from 'three';

// iPhone 17 Pro Max, built from its published dimensions. One unit is one
// millimetre; the origin is the centre of the body, +Z faces the viewer.
export const PHONE = { width: 78, height: 163.4, depth: 8.75 };

const BEZEL = 2.55;
export const SCREEN = {
    width: PHONE.width - BEZEL * 2,
    height: PHONE.height - BEZEL * 2,
    pixelWidth: 1320,
    pixelHeight: 2868,
};

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/**
 * Counter-clockwise rounded rectangle as points with outward normals.
 * `power` 2 is a circular corner; higher values give the continuous-curvature
 * corner used on the real body and display.
 */
function outline(width, height, radius, power = 2, segments = 24) {
    const r = Math.min(radius, width / 2, height / 2);
    const cx = width / 2 - r;
    const cy = height / 2 - r;
    const points = [];
    for (let corner = 0; corner < 4; corner++) {
        const turn = (corner * Math.PI) / 2;
        const cos = Math.round(Math.cos(turn));
        const sin = Math.round(Math.sin(turn));
        const sx = corner === 0 || corner === 3 ? 1 : -1;
        const sy = corner < 2 ? 1 : -1;
        for (let i = 0; i <= segments; i++) {
            const a = (i / segments) * (Math.PI / 2);
            const ux = Math.max(0, Math.cos(a)) ** (2 / power);
            const uy = Math.max(0, Math.sin(a)) ** (2 / power);
            let nx = ux ** (power - 1);
            let ny = uy ** (power - 1);
            const length = Math.hypot(nx, ny);
            nx /= length;
            ny /= length;
            points.push({
                x: sx * cx + (cos * ux - sin * uy) * r,
                y: sy * cy + (sin * ux + cos * uy) * r,
                nx: cos * nx - sin * ny,
                ny: sin * nx + cos * ny,
            });
        }
    }
    return points;
}

/** Arc through a loft profile, as [offset, z] pairs. Angles in degrees. */
function arc(offset, z, radius, from, to, steps = 10) {
    return Array.from({ length: steps + 1 }, (_, i) => {
        const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / steps);
        return [offset + Math.cos(a) * radius, z + Math.sin(a) * radius];
    });
}

/**
 * Sweeps a profile of [offset, z] pairs, listed front to back, around an
 * outline. Joints sharper than 40 degrees stay hard; the rest are smoothed.
 */
function loft(ring, profile, closed = true) {
    const normals = [];
    for (let j = 0; j < profile.length - 1; j++) {
        const dOffset = profile[j + 1][0] - profile[j][0];
        const dz = profile[j + 1][1] - profile[j][1];
        const length = Math.hypot(dOffset, dz) || 1;
        normals.push([-dz / length, dOffset / length]);
    }
    const blend = (a, b) => {
        if (!b || a[0] * b[0] + a[1] * b[1] < 0.766) return a;
        const n = [a[0] + b[0], a[1] + b[1]];
        const length = Math.hypot(n[0], n[1]);
        return [n[0] / length, n[1] / length];
    };

    const position = [];
    const normal = [];
    const index = [];
    const count = ring.length;
    const push = ([offset, z], [no, nz]) => {
        for (const p of ring) {
            position.push(p.x + p.nx * offset, p.y + p.ny * offset, z);
            normal.push(p.nx * no, p.ny * no, nz);
        }
    };

    for (let j = 0; j < normals.length; j++) {
        const base = position.length / 3;
        push(profile[j], blend(normals[j], normals[j - 1]));
        push(profile[j + 1], blend(normals[j], normals[j + 1]));
        for (let i = 0; i < (closed ? count : count - 1); i++) {
            const a = base + i;
            const b = base + ((i + 1) % count);
            index.push(a, a + count, b, b, a + count, b + count);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setIndex(index);
    return geometry;
}

/** Flat, forward-facing fill for an outline, with UVs spanning its bounds. */
function cap(ring, offset = 0, z = 0) {
    const points = ring.map((p) => [p.x + p.nx * offset, p.y + p.ny * offset]);
    const halfWidth = Math.max(...points.map((p) => p[0]));
    const halfHeight = Math.max(...points.map((p) => p[1]));
    const position = [0, 0, z];
    const normal = [0, 0, 1];
    const uv = [0.5, 0.5];
    const index = [];
    points.forEach(([x, y], i) => {
        position.push(x, y, z);
        normal.push(0, 0, 1);
        uv.push(0.5 + x / halfWidth / 2, 0.5 + y / halfHeight / 2);
        index.push(0, i + 1, ((i + 1) % points.length) + 1);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    return geometry;
}

/** Solid of revolution about Z from [radius, z] pairs. */
function turned(profile) {
    const points = profile.map(([radius, z]) => new THREE.Vector2(radius, z));
    return new THREE.LatheGeometry(points, 72).rotateX(Math.PI / 2);
}

const disc = (radius, z = 0) => new THREE.CircleGeometry(radius, 48).translate(0, 0, z);

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export function createPhone() {
    const { width: W, height: H, depth: D } = PHONE;
    const group = new THREE.Group();

    const metal = new THREE.MeshPhysicalMaterial({ metalness: 0.72, roughness: 0.42 });
    const polished = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.16 });
    const backGlass = new THREE.MeshPhysicalMaterial({ metalness: 0.45, roughness: 0.5 });
    const antenna = new THREE.MeshPhysicalMaterial({ metalness: 0.1, roughness: 0.55 });
    const seam = new THREE.MeshStandardMaterial({ metalness: 0.4, roughness: 0.8 });
    const cavity = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 });
    const blackGlass = new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: 0.08 });
    const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const speaker = new THREE.MeshBasicMaterial({ color: 0x161616 });
    const barrel = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, metalness: 0.6, roughness: 0.42 });
    const optic = new THREE.MeshPhysicalMaterial({
        color: 0x07060f,
        roughness: 0.05,
        clearcoat: 1,
        iridescence: 1,
        iridescenceIOR: 1.9,
        iridescenceThicknessRange: [260, 260],
    });
    const flash = new THREE.MeshPhysicalMaterial({ color: 0xf3ead6, roughness: 0.35, clearcoat: 1 });
    const flashCore = new THREE.MeshPhysicalMaterial({ color: 0xf0d48a, roughness: 0.3, clearcoat: 1 });
    // Unlit, so the uploaded pixels reach the page with their exact colours.
    const display = new THREE.MeshBasicMaterial({ toneMapped: false });
    // Glass contributes only its reflections, added on top of the display.
    const glare = new THREE.MeshPhysicalMaterial({
        color: 0x000000,
        roughness: 0.1,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };
    // A face is a local frame whose +Z points out of one side of the body.
    const face = (x, y, z, rx, ry) => {
        const frame = new THREE.Group();
        frame.position.set(x, y, z);
        frame.rotation.set(rx, ry, 0);
        group.add(frame);
        return frame;
    };

    const front = D / 2;
    const bodyRing = outline(W, H, 16, 2.45, 40);
    const frontEdge = 1.5;
    const backEdge = 2.6;
    const sideProfile = [
        [-frontEdge, front - 0.3],
        ...arc(-frontEdge, front - 0.3 - frontEdge, frontEdge, 90, 0),
        ...arc(-backEdge, -front + backEdge, backEdge, 0, -90, 14),
    ];
    add(group, loft(bodyRing, sideProfile), metal);

    // Front: black border, lit display, island, then the reflective cover.
    const glassZ = front + 0.05;
    add(group, loft(bodyRing, [...arc(-1.5, glassZ - 0.3, 0.3, 90, 0, 6), [-1.2, front - 1]]), blackGlass);
    add(group, cap(bodyRing, -1.5, glassZ), black);
    const screenMesh = add(group, cap(bodyRing, -BEZEL, glassZ + 0.07), display);

    const island = new THREE.Group();
    const islandY = H / 2 - BEZEL - 5.35;
    island.position.set(0, islandY, glassZ + 0.14);
    add(island, cap(outline(20.7, 6.1, 3.05)), black);
    add(island, disc(1.75, 0.03), new THREE.MeshBasicMaterial({ color: 0x05060b }), 7.1);
    add(island, disc(0.95, 0.06), new THREE.MeshBasicMaterial({ color: 0x0c1026 }), 7.1);
    group.add(island);

    add(group, cap(outline(9.5, 0.42, 0.21)), speaker, 0, H / 2 - 1.86, glassZ + 0.03);
    const glareMesh = add(group, cap(bodyRing, -1.5, glassZ + 0.24), glare);
    glareMesh.renderOrder = 2;

    // Back: body, inset glass, camera plateau.
    const back = face(0, 0, -front, 0, Math.PI);
    add(back, cap(bodyRing, -backEdge, 0), metal);
    const panelY = -22.9;
    const panel = outline(70.6, 108.6, 13, 2.45);
    add(back, cap(panel, 0.16, 0.03), seam, 0, panelY);
    add(back, cap(panel, 0, 0.07), backGlass, 0, panelY);

    const plateauY = H / 2 - 23.6;
    const plateauZ = 2.4;
    const plateau = outline(69.4, 38.6, 15.5, 2.45);
    add(
        back,
        loft(plateau, [
            ...arc(-1.1, plateauZ - 1.1, 1.1, 90, 0),
            ...arc(1.3, 1.3, 1.3, 180, 270),
        ]),
        metal,
        0,
        plateauY,
    );
    add(back, cap(plateau, -1.1, plateauZ), metal, 0, plateauY);

    const lensAt = (x, y) => {
        const lens = new THREE.Group();
        lens.position.set(x, y, plateauZ);
        add(lens, turned([[8.35, 0.04], [8, 0.04]]), seam);
        add(lens, turned([[8, 0], [8, 1.35], [7.93, 1.55], [7.75, 1.68], [7.5, 1.7], [7.05, 1.7], [6.95, 1.62], [6.9, 1.3]]), polished);
        add(lens, turned([[6.95, 1.42], [5.7, 1.38], [5.6, 0.95], [4.7, 0.85], [4.6, 0.45], [3.7, 0.4], [3.6, 0.1]]), barrel);
        const dome = Array.from({ length: 13 }, (_, i) => {
            const t = 1 - i / 12;
            return [3.7 * t, 0.1 + 0.75 * (1 - t * t)];
        });
        add(lens, turned(dome), optic);
        const cover = add(lens, disc(6.95, 1.52), glare);
        cover.renderOrder = 2;
        back.add(lens);
    };
    const column = -W / 2 + 14.5;
    lensAt(column, plateauY + 9.9);
    lensAt(column, plateauY - 9.9);
    lensAt(column + 17.4, plateauY);

    const sensors = W / 2 - 14.8;
    add(back, disc(3.35, 0.04), seam, sensors, plateauY + 9.9, plateauZ);
    add(back, disc(3.1, 0.08), flash, sensors, plateauY + 9.9, plateauZ);
    add(back, disc(1.7, 0.12), flashCore, sensors, plateauY + 9.9, plateauZ);
    add(back, disc(3.35, 0.04), seam, sensors, plateauY - 9.9, plateauZ);
    add(back, disc(3.1, 0.08), blackGlass, sensors, plateauY - 9.9, plateauZ);
    add(back, disc(0.65, 0.05), cavity, sensors, plateauY, plateauZ);

    // Buttons. `top` and `length` are measured down from the top edge.
    const sideZ = 0.25;
    const right = face(W / 2, 0, sideZ, 0, Math.PI / 2);
    const left = face(-W / 2, 0, sideZ, 0, -Math.PI / 2);
    const button = (side, top, length, raise = 0.5) => {
        const y = H / 2 - top - length / 2;
        const ring = outline(3, length, 1.5, 2, 12);
        add(side, cap(ring, 0.16, 0.04), cavity, 0, y);
        add(side, loft(ring, [...arc(-0.22, raise - 0.22, 0.22, 90, 0, 5), [0, 0]]), metal, 0, y);
        add(side, cap(ring, -0.22, raise), metal, 0, y);
    };
    button(left, 27.8, 7);
    button(left, 39.4, 12);
    button(left, 55.4, 12);
    button(right, 45.5, 20);
    // Camera Control sits flush, under a strip of glass.
    const control = outline(3, 19.5, 1.5, 2, 12);
    const controlY = H / 2 - 95 - 19.5 / 2;
    add(right, cap(control, 0.2, 0.04), seam, 0, controlY);
    add(right, cap(control, 0, 0.08), metal, 0, controlY);

    // Bottom: USB-C, speaker and microphone holes, screws.
    const bottom = face(0, -H / 2, sideZ, Math.PI / 2, 0);
    const port = outline(9, 3.1, 1.55);
    add(bottom, cap(port, 0.22, 0.04), polished);
    add(bottom, cap(port, 0, 0.08), cavity);
    add(bottom, cap(outline(6.4, 0.7, 0.3), 0, 0.12), barrel);
    for (const side of [-1, 1]) {
        add(bottom, disc(0.85, 0.04), polished, side * 8);
        add(bottom, disc(0.5, 0.08), cavity, side * 8);
        for (let i = 0; i < 5; i++) {
            add(bottom, disc(0.82, 0.04), cavity, side * (11.6 + i * 2.75));
        }
    }

    // Antenna breaks wrap the frame a little inside each corner.
    const band = (x, y, nx, ny) => {
        const along = 0.55;
        const ring = [-along, along].map((t) => ({ x: x - ny * t, y: y + nx * t, nx, ny }));
        const raised = sideProfile.slice(4).map(([offset, z]) => [offset + 0.03, z]);
        add(group, loft(ring, raised, false), antenna);
    };
    for (const side of [-1, 1]) {
        band((side * W) / 2, H / 2 - 20.5, side, 0);
        band((side * W) / 2, -H / 2 + 20.5, side, 0);
    }

    const tint = new THREE.Color();
    return {
        group,
        screenMesh,
        setFinish(hex) {
            tint.set(hex);
            metal.color.copy(tint);
            polished.color.copy(tint).lerp(new THREE.Color(0xffffff), 0.12);
            backGlass.color.copy(tint).lerp(new THREE.Color(0xffffff), 0.03);
            antenna.color.copy(tint).multiplyScalar(0.62);
            seam.color.copy(tint).multiplyScalar(0.3);
        },
        setScreen(texture) {
            display.map = texture;
            display.needsUpdate = true;
        },
        // Set per material, because three.js only honours a material's own
        // envMapIntensity when it also has its own envMap.
        setGlareEnvironment(texture, rotation) {
            glare.envMap = texture;
            glare.envMapRotation.y = rotation;
            glare.needsUpdate = true;
        },
        setGlass({ brightness, roughness, reflections }) {
            display.color.setScalar(brightness);
            glare.roughness = 0.03 + roughness * 0.75;
            glare.envMapIntensity = reflections * 0.3;
            glareMesh.visible = reflections > 0;
        },
        setIsland(visible) {
            island.visible = visible;
        },
    };
}

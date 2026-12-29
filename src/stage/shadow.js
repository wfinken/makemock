import * as THREE from 'three';

const SIZE = 512;
const EXTENT = 420; // millimetres covered by the shadow plane

const quadVertex = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const blurFragment = `
uniform sampler2D map;
uniform vec2 direction;
varying vec2 vUv;
void main() {
    float sum = 0.0;
    float total = 0.0;
    for (int i = -12; i <= 12; i++) {
        float weight = exp(-float(i * i) / 60.0);
        sum += texture2D(map, vUv + direction * float(i)).a * weight;
        total += weight;
    }
    gl_FragColor = vec4(0.0, 0.0, 0.0, sum / total);
}`;

const planeFragment = `
uniform sampler2D map;
uniform float opacity;
varying vec2 vUv;
void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(map, vUv).a * opacity); }`;

/** Soft shadow the phone casts on an unseen wall behind it. */
export function createShadow() {
    const target = () => new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false });
    const first = target();
    const second = target();
    const camera = new THREE.OrthographicCamera(-EXTENT / 2, EXTENT / 2, EXTENT / 2, -EXTENT / 2, 1, 1000);
    camera.position.z = 500;
    const silhouette = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
    const blur = new THREE.ShaderMaterial({
        uniforms: { map: { value: null }, direction: { value: new THREE.Vector2() } },
        vertexShader: quadVertex,
        fragmentShader: blurFragment,
        blending: THREE.NoBlending,
        depthTest: false,
        depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
    quad.frustumCulled = false;
    const blurScene = new THREE.Scene().add(quad);
    const casterScene = new THREE.Scene();
    casterScene.overrideMaterial = silhouette;

    const material = new THREE.ShaderMaterial({
        uniforms: { map: { value: first.texture }, opacity: { value: 0 } },
        vertexShader: `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: planeFragment,
        transparent: true,
        depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(EXTENT, EXTENT), material);
    plane.position.set(0, -16, -70);
    plane.renderOrder = -1;

    return {
        plane,
        render(renderer, caster, opacity, softness) {
            material.uniforms.opacity.value = opacity;
            plane.visible = opacity > 0;
            if (!plane.visible) return;

            const home = caster.parent;
            const clearColor = renderer.getClearColor(new THREE.Color());
            const clearAlpha = renderer.getClearAlpha();
            casterScene.add(caster);
            renderer.setClearColor(0x000000, 0);
            renderer.setRenderTarget(first);
            renderer.clear();
            renderer.render(casterScene, camera);
            home.add(caster);

            // Widening passes approximate a large Gaussian at low cost.
            for (const spread of [0.35, 1]) {
                const step = ((0.4 + softness * 2.6) * spread) / SIZE;
                blur.uniforms.map.value = first.texture;
                blur.uniforms.direction.value.set(step, 0);
                renderer.setRenderTarget(second);
                renderer.render(blurScene, camera);
                blur.uniforms.map.value = second.texture;
                blur.uniforms.direction.value.set(0, step);
                renderer.setRenderTarget(first);
                renderer.render(blurScene, camera);
            }
            renderer.setRenderTarget(null);
            renderer.setClearColor(clearColor, clearAlpha);
        },
        dispose() {
            first.dispose();
            second.dispose();
            material.dispose();
            blur.dispose();
            silhouette.dispose();
            plane.geometry.dispose();
            quad.geometry.dispose();
        },
    };
}

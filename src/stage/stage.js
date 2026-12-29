import * as THREE from 'three';
import { createPhone, PHONE } from './phone.js';
import { bakeRig } from './lighting.js';
import { createShadow } from './shadow.js';
import { motionPose } from './motion.js';

const POSE = ['yaw', 'pitch', 'roll', 'zoom'];
const FULL_TURN = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;

/** Everything on screen: phone, light, shadow, background, motion and drag. */
export class Stage {
    /**
     * @param {HTMLElement} host element the canvas fills
     * @param {object} settings see settings.js
     * @param {object} [options]
     * @param {boolean} [options.zoom] allow wheel and pinch zoom
     * @param {boolean} [options.still] never animate (reduced motion)
     */
    constructor(host, settings, { zoom = false, still = false } = {}) {
        this.host = host;
        this.settings = {};
        this.allowZoom = zoom;
        this.still = still;
        this.onPose = null;
        this.pose = { zoom: 1, ...settings.home };
        this.target = { ...this.pose };
        this.pointer = { x: 0, y: 0 };
        this.pointerEased = { x: 0, y: 0 };
        this.touches = new Map();
        this.time = 0;
        this.dirty = true;
        this.paused = false;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer = renderer;
        this.canvas = renderer.domElement;
        this.canvas.style.cssText = 'display:block;width:100%;height:100%;outline-offset:-3px';
        host.append(this.canvas);

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera();
        this.phone = createPhone();
        this.shadow = createShadow();
        this.scene.add(this.phone.group, this.shadow.plane, this.createBackground());
        this.phone.group.rotation.order = 'ZXY';

        this.listeners = new AbortController();
        this.listen();
        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(host);
        this.update(settings);
        this.resize();
        this.lastFrame = performance.now();
        renderer.setAnimationLoop((now) => this.tick(now));
    }

    createBackground() {
        this.gradient = new THREE.ShaderMaterial({
            uniforms: {
                from: { value: new THREE.Vector3() },
                to: { value: new THREE.Vector3() },
                angle: { value: 0 },
                aspect: { value: 1 },
            },
            vertexShader: `
varying vec2 vUv;
void main() { vUv = uv - 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
            // Same geometry and sRGB blending as a CSS linear-gradient, plus a
            // trace of noise to keep long ramps from banding.
            fragmentShader: `
uniform vec3 from;
uniform vec3 to;
uniform float angle;
uniform float aspect;
varying vec2 vUv;
void main() {
    vec2 direction = vec2(sin(angle), cos(angle));
    float span = abs(direction.x) * aspect + abs(direction.y);
    float t = dot(vUv * vec2(aspect, 1.0), direction) / span + 0.5;
    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(mix(from, to, clamp(t, 0.0, 1.0)) + noise / 255.0, 1.0);
}`,
            depthTest: false,
            depthWrite: false,
        });
        this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.gradient);
        this.backdrop.frustumCulled = false;
        this.backdrop.renderOrder = -10;
        return this.backdrop;
    }

    // -- Settings -----------------------------------------------------------

    update(next) {
        const previous = this.settings;
        const s = { ...previous, ...next };
        this.settings = s;

        if (s.color !== previous.color) this.phone.setFinish(s.color);
        if (s.lightingPreset !== previous.lightingPreset) {
            this.environment?.dispose();
            this.environment = bakeRig(this.renderer, s.lightingPreset);
            this.scene.environment = this.environment.texture;
        }
        if (s.movementType !== previous.movementType) this.time = 0;
        this.scene.environmentIntensity = s.lightIntensity;
        this.scene.environmentRotation.y = THREE.MathUtils.degToRad(s.lightAngle);
        this.phone.setGlareEnvironment(this.environment.texture, this.scene.environmentRotation.y);
        this.phone.setIsland(s.island);
        this.phone.setGlass({
            brightness: s.screenBrightness,
            roughness: s.screenRoughness,
            reflections: s.reflections * s.lightIntensity,
        });

        const solid = s.backgroundType === 'solid';
        this.backdrop.visible = s.backgroundType !== 'transparent';
        const { from, to, angle } = this.gradient.uniforms;
        const srgb = (hex) => new THREE.Vector3(...new THREE.Color(hex).convertLinearToSRGB().toArray());
        from.value.copy(srgb(solid ? s.backgroundColor : s.backgroundGradientStart));
        to.value.copy(srgb(solid ? s.backgroundColor : s.backgroundGradientEnd));
        angle.value = THREE.MathUtils.degToRad(s.backgroundGradientAngle);

        this.canvas.style.cursor = s.userInteraction ? 'grab' : '';
        this.canvas.style.touchAction = !s.userInteraction ? 'auto' : this.allowZoom ? 'none' : 'pan-y';
        this.frameCamera(this.camera.aspect);
        this.dirty = true;
    }

    /** `source` is any image source three.js accepts, usually a canvas. */
    setScreen(source) {
        this.screen?.dispose();
        const texture = new THREE.CanvasTexture(source);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        this.screen = texture;
        this.phone.setScreen(texture);
        this.dirty = true;
    }

    // -- Pose ---------------------------------------------------------------

    /** Glides to a pose, taking the short way round. */
    goTo(pose, { instant = false } = {}) {
        for (const key of POSE) if (key in pose) this.target[key] = pose[key];
        // Bring the current yaw within half a turn of the destination.
        this.pose.yaw -= Math.round((this.pose.yaw - this.target.yaw) / FULL_TURN) * FULL_TURN;
        if (instant || this.still) Object.assign(this.pose, this.target);
        if (this.settings.movementType === 'autoRotate') this.time = 0;
        this.dirty = true;
    }

    getPose() {
        return { ...this.target };
    }

    zoomBy(factor) {
        this.target.zoom = clamp(this.target.zoom * factor, 0.4, 5);
        this.dirty = true;
    }

    turnBy(yaw, pitch) {
        this.target.yaw += yaw;
        this.target.pitch = clamp(this.target.pitch + pitch, -1.5, 1.5);
        this.dirty = true;
    }

    listen() {
        const { canvas, touches } = this;
        const on = (target, type, handler, options) =>
            target.addEventListener(type, handler, { signal: this.listeners.signal, ...options });
        const spread = () => {
            const [a, b] = [...touches.values()];
            return Math.hypot(a.x - b.x, a.y - b.y);
        };

        on(canvas, 'pointerdown', (event) => {
            if (!this.settings.userInteraction || event.button !== 0) return;
            canvas.setPointerCapture(event.pointerId);
            touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
            canvas.style.cursor = 'grabbing';
        });
        on(canvas, 'pointermove', (event) => {
            const last = touches.get(event.pointerId);
            if (!last) return;
            const before = touches.size === 2 ? spread() : 0;
            touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (touches.size === 1) {
                const perPixel = 3.4 / Math.min(this.host.clientHeight, 900);
                this.turnBy((event.clientX - last.x) * perPixel, (event.clientY - last.y) * perPixel);
            } else if (before && this.allowZoom) {
                this.zoomBy(spread() / before);
            }
        });
        const release = (event) => {
            if (!touches.delete(event.pointerId) || touches.size) return;
            canvas.style.cursor = 'grab';
            if (this.settings.autoSnapBack) this.goTo(this.settings.home);
            this.onPose?.(this.getPose());
        };
        on(canvas, 'pointerup', release);
        on(canvas, 'pointercancel', release);

        on(window, 'pointermove', (event) => {
            const box = this.host.getBoundingClientRect();
            this.pointer.x = clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1);
            this.pointer.y = clamp(1 - ((event.clientY - box.top) / box.height) * 2, -1, 1);
        });
        if (this.allowZoom) {
            on(
                canvas,
                'wheel',
                (event) => {
                    if (!this.settings.userInteraction) return;
                    event.preventDefault();
                    this.zoomBy(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)));
                    this.onPose?.(this.getPose());
                },
                { passive: false },
            );
        }
    }

    // -- Rendering ----------------------------------------------------------

    resize() {
        const { clientWidth: width, clientHeight: height } = this.host;
        if (!width || !height || this.paused) return;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.5));
        this.renderer.setSize(width, height, false);
        this.frameCamera(width / height);
        this.draw();
    }

    /** Fits the phone with a margin whatever the frame's shape or lens. */
    frameCamera(aspect) {
        const { camera } = this;
        const fov = this.settings.perspective;
        const visible = Math.max(PHONE.height * 1.36, (PHONE.width * 1.6) / aspect) / this.pose.zoom;
        const distance = visible / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
        camera.fov = fov;
        camera.aspect = aspect;
        camera.position.z = distance;
        // A tight range keeps the thin layers of glass from fighting for depth.
        camera.near = Math.max(1, distance - 105);
        camera.far = distance + 110;
        camera.updateProjectionMatrix();
        this.gradient.uniforms.aspect.value = aspect;
    }

    tick(now) {
        // The first frame's timestamp can predate setup on a slow load. A
        // negative step would make the easing below explode.
        const delta = clamp((now - this.lastFrame) / 1000, 0, 0.1);
        this.lastFrame = now;
        if (this.paused) return;

        const ease = 1 - Math.exp(-delta * (this.touches.size ? 28 : 9));
        let moving = false;
        for (const key of POSE) {
            const gap = this.target[key] - this.pose[key];
            if (Math.abs(gap) > 1e-4) moving = true;
            this.pose[key] += moving ? gap * ease : gap;
        }
        const animated = this.settings.movementType !== 'static' && !this.still;
        if (animated) {
            this.time += delta;
            const follow = 1 - Math.exp(-delta * 6);
            this.pointerEased.x += (this.pointer.x - this.pointerEased.x) * follow;
            this.pointerEased.y += (this.pointer.y - this.pointerEased.y) * follow;
        }
        if (moving) this.frameCamera(this.camera.aspect);
        // A still phone costs nothing: draw only when something changed.
        if (moving || animated || this.dirty) this.draw();
    }

    draw(time = this.time, loop = 0) {
        const { group } = this.phone;
        const { pose, settings } = this;
        const offset = motionPose(this.still ? {} : settings, time, this.pointerEased, loop);
        group.position.set(offset.x, offset.y, 0);
        group.rotation.set(pose.pitch + offset.pitch, pose.yaw + offset.yaw, pose.roll + offset.roll);
        this.shadow.render(this.renderer, group, settings.shadowOpacity, settings.shadowSoftness);
        this.renderer.render(this.scene, this.camera);
        this.dirty = false;
    }

    /**
     * Hands the canvas to an exporter at an exact pixel size, then restores
     * it. `work` receives a function that draws the frame at a given time.
     */
    async capture(width, height, work) {
        const { renderer } = this;
        this.paused = true;
        renderer.setPixelRatio(1);
        renderer.setSize(width, height, false);
        this.frameCamera(width / height);
        try {
            return await work((time, loop) => this.draw(time, loop));
        } finally {
            this.paused = false;
            this.resize();
        }
    }

    dispose() {
        this.renderer.setAnimationLoop(null);
        this.listeners.abort();
        this.observer.disconnect();
        this.shadow.dispose();
        this.environment?.dispose();
        this.screen?.dispose();
        this.scene.traverse((node) => {
            node.geometry?.dispose();
            node.material?.dispose();
        });
        this.renderer.dispose();
        this.canvas.remove();
    }
}

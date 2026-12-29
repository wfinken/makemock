const ratioOf = (stage, aspectRatio) => {
    if (aspectRatio === 'native') return stage.host.clientWidth / stage.host.clientHeight;
    const [w, h] = aspectRatio.split(':').map(Number);
    return w / h;
};

// Video encoders need even dimensions.
const even = (n) => Math.max(2, Math.round(n / 2) * 2);

// Lets the page paint and handle clicks between frames. A message is used
// because timers are throttled in background tabs.
const nextTask = () =>
    new Promise((resolve) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => {
            port1.close();
            resolve();
        };
        port2.postMessage(null);
    });

export function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const stamp = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
};

/** Bounds of everything not fully transparent, padded, in pixels. */
function opaqueBounds(canvas) {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    let left = width;
    let top = height;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * 4 + 3] < 4) continue;
            if (x < left) left = x;
            if (x > right) right = x;
            if (y < top) top = y;
            if (y > bottom) bottom = y;
        }
    }
    if (right < 0) return { x: 0, y: 0, width, height };
    const pad = Math.round(Math.max(width, height) * 0.01);
    const x = Math.max(0, left - pad);
    const y = Math.max(0, top - pad);
    return { x, y, width: Math.min(width, right + pad + 1) - x, height: Math.min(height, bottom + pad + 1) - y };
}

/** Saves a PNG whose long edge is `longEdge` pixels. */
export async function exportImage(stage, { aspectRatio, longEdge, trim }) {
    const ratio = ratioOf(stage, aspectRatio);
    const edge = Math.min(longEdge, stage.renderer.capabilities.maxTextureSize);
    const width = Math.round(ratio >= 1 ? edge : edge * ratio);
    const height = Math.round(ratio >= 1 ? edge / ratio : edge);
    const time = stage.time;

    const blob = await stage.capture(width, height, async (draw) => {
        const copy = () => {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            draw(time, 0);
            canvas.getContext('2d').drawImage(stage.canvas, 0, 0);
            return canvas;
        };
        let output = copy();
        if (trim) {
            // Measure against an empty background, then cut the real frame.
            const { backdrop } = stage;
            const shown = backdrop.visible;
            backdrop.visible = false;
            const box = opaqueBounds(copy());
            backdrop.visible = shown;
            const cut = document.createElement('canvas');
            cut.width = box.width;
            cut.height = box.height;
            cut.getContext('2d').drawImage(output, -box.x, -box.y);
            output = cut;
        }
        return new Promise((resolve, reject) =>
            output.toBlob((result) => (result ? resolve(result) : reject(new Error('The image was too large to save.')))),
        );
    });
    download(blob, `makemock-${stamp()}.png`);
}

/**
 * Renders a clip frame by frame, so its timing is exact however slow the
 * machine is. MP4 where the browser can encode it, otherwise WebM; a
 * transparent background always uses WebM, which can carry alpha.
 */
export async function exportVideo(stage, { aspectRatio, seconds, fps = 60, transparent, onProgress, signal }) {
    if (!('VideoEncoder' in window)) throw new Error("This browser can't encode video. Try a recent Chrome, Edge or Safari.");
    const media = await import('mediabunny').catch(() => {
        throw new Error("The video encoder didn't load. Check your connection and reload.");
    });

    const ratio = ratioOf(stage, aspectRatio);
    const long = 1920;
    const width = even(ratio >= 1 ? long : long * ratio);
    const height = even(ratio >= 1 ? long / ratio : long);

    const size = { width, height };
    const mp4 = !transparent && (await media.getFirstEncodableVideoCodec(['avc', 'hevc'], size));
    const codec = mp4 || (await media.getFirstEncodableVideoCodec(['vp9', 'vp8'], size));
    if (!codec) throw new Error("This browser can't encode video at this size.");

    const output = new media.Output({
        format: mp4 ? new media.Mp4OutputFormat() : new media.WebMOutputFormat(),
        target: new media.BufferTarget(),
    });

    await stage.capture(width, height, async (draw) => {
        const source = new media.CanvasSource(stage.canvas, {
            codec,
            bitrate: media.QUALITY_VERY_HIGH,
            alpha: transparent ? 'keep' : 'discard',
        });
        output.addVideoTrack(source, { frameRate: fps });
        await output.start();
        const frames = seconds * fps;
        for (let i = 0; i < frames; i++) {
            if (signal?.aborted) {
                await output.cancel();
                return;
            }
            draw(i / fps, seconds);
            await source.add(i / fps, 1 / fps);
            onProgress?.((i + 1) / frames);
            await nextTask();
        }
        await output.finalize();
    });
    if (signal?.aborted) return;

    const extension = mp4 ? 'mp4' : 'webm';
    download(new Blob([output.target.buffer], { type: `video/${extension}` }), `makemock-${stamp()}.${extension}`);
}

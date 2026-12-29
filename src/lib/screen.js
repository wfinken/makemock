import { SCREEN } from '../stage/phone.js';

export const SAMPLES = [
    { id: 'lock', label: 'Lock screen', url: '/screens/lock.webp' },
    { id: 'app', label: 'App', url: '/screens/app.webp' },
];

async function decode(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
}

/** Draws an image onto a canvas with the display's exact pixel dimensions. */
export async function composeScreen(url, fit) {
    const image = await decode(url);
    const { pixelWidth: width, pixelHeight: height } = SCREEN;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';

    // An SVG without a size reports 0; treat it as already screen-shaped.
    const sourceWidth = image.naturalWidth || width;
    const sourceHeight = image.naturalHeight || height;
    let scaleX = width / sourceWidth;
    let scaleY = height / sourceHeight;
    if (fit !== 'stretch') {
        scaleX = scaleY = fit === 'contain' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
    }
    const w = sourceWidth * scaleX;
    const h = sourceHeight * scaleY;
    context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    return canvas;
}

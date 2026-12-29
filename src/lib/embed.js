import { REVISION } from 'three';
// The embed ships the editor's own stage code, so the two can't drift apart.
import phone from '../stage/phone.js?raw';
import lighting from '../stage/lighting.js?raw';
import shadow from '../stage/shadow.js?raw';
import motion from '../stage/motion.js?raw';
import stage from '../stage/stage.js?raw';

const inline = (source) =>
    source
        .replace(/^import .*;\n/gm, '')
        .replace(/^export /gm, '')
        .trim();

/** A complete HTML page that renders the current mockup on its own. */
export function createEmbed(settings, screen) {
    // `<` is escaped so no value can close the script element.
    const json = JSON.stringify(settings, null, 2).replaceAll('<', '\\u003c');
    const three = `https://cdn.jsdelivr.net/npm/three@0.${REVISION}.0/build/three.module.min.js`;
    const core = three.replace('module', 'core');

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Phone mockup</title>
<link rel="modulepreload" href="${core}" crossorigin>
<style>
html, body { height: 100%; margin: 0; background: transparent; }
#makemock { width: 100%; height: 100%; }
</style>
<script type="importmap">
{ "imports": { "three": "${three}" } }
</script>
</head>
<body>
<div id="makemock" role="img" aria-label="Phone mockup"></div>
<script type="module">
import * as THREE from 'three';

const SETTINGS = ${json};

// Swap in any image URL. 1320 x 2868 pixels fills the display exactly.
const SCREEN_IMAGE = '${screen}';

${[phone, lighting, shadow, motion, stage].map(inline).join('\n\n')}

const mockup = new Stage(document.getElementById('makemock'), SETTINGS, {
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
});
const image = new Image();
image.crossOrigin = 'anonymous';
image.src = SCREEN_IMAGE;
image.decode().then(() => mockup.setScreen(image));
</script>
</body>
</html>
`;
}

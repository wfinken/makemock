# MakeMock

Put a screenshot on a 3D iPhone 17 Pro Max, light it, animate it, and export an image, a looping video or a self-contained embed. Runs entirely in the browser; images never leave your machine.

**[makemock.williamfinken.com](https://makemock.williamfinken.com)**

![Two phones rendered in MakeMock](public/og.jpg)

## What it does

- **Screen**: choose, drop or paste an image. Fill, fit or stretch it, and set brightness, reflections and matte glass. Screen pixels are drawn unlit, so colours match the source.
- **Body**: seven finishes or any custom colour.
- **Scene**: gradient, solid or transparent background, five light setups with adjustable direction and strength, a soft shadow, lens perspective and frame ratio.
- **Motion**: spin, float or follow the pointer. Drag to rotate, scroll or pinch to zoom, arrow keys when the preview is focused.
- **Export**
  - PNG up to 3840 px, with transparency and an optional trim to the phone
  - Video loops at 1920 px and 60 fps, rendered frame by frame so the last frame meets the first. MP4, or WebM when the background is transparent or MP4 can't be encoded
  - One HTML file that renders the same phone, lighting and motion anywhere

## Development

Needs Node.js 20.19 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build
npx wrangler deploy   # Cloudflare Workers, after a build
```

## How it fits together

`src/stage` is plain three.js with no framework or asset files. The editor imports it, and the embed exporter inlines the same source files, so an embed always matches the editor. Keep these files importing only `three` and each other, one import per line.

| Path | Role |
| --- | --- |
| `src/stage/phone.js` | The phone, built procedurally in millimetres |
| `src/stage/lighting.js` | Light setups, baked to environment maps at runtime |
| `src/stage/shadow.js` | Blurred wall shadow |
| `src/stage/motion.js` | Motion as a pure function of time |
| `src/stage/stage.js` | Scene, camera, dragging and the render loop |
| `src/stage/settings.js` | Default settings and view presets |
| `src/lib` | Image, video and embed export, screen composition, saved settings |
| `src/components` | The React interface |

Built with React, three.js, Vite and [Mediabunny](https://mediabunny.dev).

Not affiliated with Apple. iPhone is a trademark of Apple Inc.

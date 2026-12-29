import { useEffect, useRef, useState } from 'react';
import { Stage } from './stage/stage.js';
import { DEFAULTS } from './stage/settings.js';
import { composeScreen, SAMPLES } from './lib/screen.js';
import { loadSettings, saveSettings } from './lib/settings-store.js';
import { download, exportImage, exportVideo } from './lib/export.js';
import { createEmbed } from './lib/embed.js';
import { inkOn } from './lib/color.js';
import EmbedDialog from './components/EmbedDialog.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import Inspector from './components/Inspector.jsx';
import ViewDock from './components/ViewDock.jsx';

const ARROWS = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };

export default function App() {
    const [settings, setSettings] = useState(loadSettings);
    const [image, setImage] = useState(SAMPLES[0]);
    const [tab, setTab] = useState('screen');
    const [busy, setBusy] = useState(null);
    const [progress, setProgress] = useState(0);
    const [embed, setEmbed] = useState(null);
    const [message, setMessage] = useState(null);
    const [dropping, setDropping] = useState(false);
    const [unsupported, setUnsupported] = useState(false);
    const host = useRef(null);
    const stage = useRef(null);
    const screen = useRef(null);
    const recording = useRef(null);
    const initial = useRef(settings);

    const set = (patch) => setSettings((current) => ({ ...current, ...patch }));

    useEffect(() => {
        try {
            stage.current = new Stage(host.current, initial.current, { zoom: true });
        } catch (error) {
            console.error(error);
            queueMicrotask(() => setUnsupported(true));
            return;
        }
        return () => {
            stage.current.dispose();
            stage.current = null;
        };
    }, []);

    useEffect(() => {
        stage.current?.update(settings);
        saveSettings(settings);
    }, [settings]);

    useEffect(() => {
        let current = true;
        composeScreen(image.url, settings.screenFit)
            .then((canvas) => {
                if (!current) return;
                screen.current = canvas;
                stage.current?.setScreen(canvas);
            })
            .catch(() => {
                if (!current) return;
                setMessage("That image couldn't be read. Try a PNG or JPEG.");
                setImage(SAMPLES[0]);
            });
        return () => {
            current = false;
        };
    }, [image, settings.screenFit]);

    // Uploaded images live behind object URLs until they are replaced.
    useEffect(() => () => {
        if (image.url.startsWith('blob:')) URL.revokeObjectURL(image.url);
    }, [image]);

    const pickFile = (file) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setMessage('Choose an image file, such as a PNG or JPEG.');
            return;
        }
        setImage({ id: 'upload', label: file.name, url: URL.createObjectURL(file) });
    };

    useEffect(() => {
        const paste = (event) => {
            const file = [...event.clipboardData.files].find((item) => item.type.startsWith('image/'));
            if (file) pickFile(file);
        };
        window.addEventListener('paste', paste);
        return () => window.removeEventListener('paste', paste);
    }, []);

    useEffect(() => {
        if (!message) return;
        const timer = setTimeout(() => setMessage(null), 5000);
        return () => clearTimeout(timer);
    }, [message]);

    const run = async (kind, work) => {
        if (!stage.current || busy) return;
        setBusy(kind);
        try {
            await work(stage.current);
        } catch (error) {
            console.error(error);
            setMessage(error.message || 'The export failed. Try a smaller size.');
        } finally {
            setBusy(null);
        }
    };

    const saveImage = (options) =>
        run('image', (target) => exportImage(target, { ...options, aspectRatio: settings.aspectRatio }));

    const saveVideo = (seconds) =>
        run('video', async (target) => {
            recording.current = new AbortController();
            setProgress(0);
            await exportVideo(target, {
                seconds,
                aspectRatio: settings.aspectRatio,
                transparent: settings.backgroundType === 'transparent',
                onProgress: setProgress,
                signal: recording.current.signal,
            });
        });

    const [w, h] = settings.aspectRatio.split(':').map(Number);

    return (
        <div
            className="app"
            style={{ '--accent': settings.color, '--on-accent': inkOn(settings.color) }}
            onDragOver={(event) => {
                event.preventDefault();
                setDropping(true);
            }}
            onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setDropping(false);
            }}
            onDrop={(event) => {
                event.preventDefault();
                setDropping(false);
                pickFile(event.dataTransfer.files[0]);
            }}
        >
            <main className="workspace">
                <div className="frame-area" data-fitted={settings.aspectRatio !== 'native'}>
                    <div
                        ref={host}
                        className="frame"
                        style={h ? { '--ratio': w / h } : undefined}
                        tabIndex={0}
                        role="application"
                        aria-label="Phone preview. Use the arrow keys to rotate."
                        onKeyDown={(event) => {
                            const turn = ARROWS[event.key];
                            if (!turn) return;
                            event.preventDefault();
                            stage.current?.turnBy(...turn);
                        }}
                    />
                    {unsupported && <p className="unsupported">MakeMock needs WebGL 2, which is turned off or missing in this browser.</p>}
                </div>
                <h1 className="wordmark">
                    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
                        <rect width="28" height="28" rx="7" fill="var(--accent)" />
                        <g fill="none" stroke="var(--on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="8" y="4.5" width="12" height="19" rx="3" />
                            <path d="m12.500 11.5-2 2.5 2 2.500M15.500 11.500l2 2.5-2 2.5" strokeWidth="1.6" />
                        </g>
                    </svg>
                    MakeMock
                </h1>
                <ViewDock
                    onView={(view) => stage.current?.goTo(view)}
                    onZoom={(factor) => stage.current?.zoomBy(factor)}
                    onSaveView={() => {
                        if (!stage.current) return;
                        set({ home: stage.current.getPose() });
                        setMessage('Saved as the default view.');
                    }}
                    onResetView={() => stage.current?.goTo(settings.home)}
                />
                <p className="toast" role="status" data-visible={!!message}>
                    {message}
                </p>
                {dropping && <div className="drop">Drop your screenshot</div>}
            </main>

            <Inspector
                settings={settings}
                set={set}
                image={image}
                onImage={setImage}
                onPickFile={pickFile}
                tab={tab}
                onTab={setTab}
                onResetAll={() => {
                    setSettings(DEFAULTS);
                    stage.current?.goTo(DEFAULTS.home);
                }}
            >
                <ExportPanel
                    busy={busy}
                    progress={progress}
                    canRecord={settings.movementType !== 'static'}
                    onImage={saveImage}
                    onVideo={saveVideo}
                    onCancel={() => recording.current?.abort()}
                    onEmbed={() => {
                        if (screen.current) setEmbed(createEmbed(settings, screen.current.toDataURL('image/jpeg', 0.88)));
                    }}
                />
            </Inspector>

            {embed && (
                <EmbedDialog
                    code={embed}
                    onClose={() => setEmbed(null)}
                    onDownload={() => download(new Blob([embed], { type: 'text/html' }), 'makemock.html')}
                />
            )}
        </div>
    );
}

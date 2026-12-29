import { useState } from 'react';
import { Select, Switch } from './controls.jsx';

export default function ExportPanel({ busy, progress, canRecord, onImage, onVideo, onCancel, onEmbed }) {
    const [longEdge, setLongEdge] = useState('3840');
    const [seconds, setSeconds] = useState('5');
    const [trim, setTrim] = useState(false);

    if (busy === 'video') {
        return (
            <div className="rendering">
                <label htmlFor="render-progress">Rendering video, {Math.round(progress * 100)}%</label>
                <progress id="render-progress" value={progress} />
                <button type="button" onClick={onCancel}>
                    Cancel
                </button>
            </div>
        );
    }

    return (
        <>
            <Switch label="Trim image to the phone" checked={trim} onChange={setTrim} />
            <div className="export-row">
                <button
                    type="button"
                    className="primary"
                    disabled={!!busy}
                    onClick={() => onImage({ longEdge: Number(longEdge), trim })}
                >
                    {busy === 'image' ? 'Saving…' : 'Save image'}
                </button>
                <Select
                    label="Image size"
                    value={longEdge}
                    options={[['1920', '1920 px'], ['2880', '2880 px'], ['3840', '3840 px']]}
                    onChange={setLongEdge}
                />
            </div>
            <div className="export-row">
                <button
                    type="button"
                    disabled={!!busy || !canRecord}
                    aria-describedby={canRecord ? undefined : 'video-hint'}
                    onClick={() => onVideo(Number(seconds))}
                >
                    Save video loop
                </button>
                <Select
                    label="Video length"
                    value={seconds}
                    options={[['3', '3 sec'], ['5', '5 sec'], ['10', '10 sec']]}
                    onChange={setSeconds}
                />
            </div>
            {!canRecord && (
                <p id="video-hint" className="hint">
                    Turn on a motion to save video.
                </p>
            )}
            <button type="button" disabled={!!busy} onClick={onEmbed}>
                Get embed code
            </button>
        </>
    );
}

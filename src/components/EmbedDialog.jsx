import { useEffect, useRef, useState } from 'react';

export default function EmbedDialog({ code, onClose, onDownload }) {
    const dialog = useRef(null);
    const [status, setStatus] = useState('Copy code');

    useEffect(() => {
        dialog.current.showModal();
    }, []);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setStatus('Copied');
        } catch {
            setStatus("Couldn't copy, use Download");
        }
    };

    return (
        <dialog
            ref={dialog}
            className="embed"
            aria-labelledby="embed-title"
            onClose={onClose}
            onClick={(event) => event.target === dialog.current && dialog.current.close()}
        >
            <div>
                <h2 id="embed-title">Embed this mockup</h2>
                <p>
                    One HTML file with the same phone, lighting and motion as the editor. Your screen image is included.
                    Host it and point an iframe at it, or open it directly.
                </p>
                {/* The middle is mostly inlined image data, so only the head is shown. */}
                <pre tabIndex={0}>{code.slice(0, 1500)}…</pre>
                <footer>
                    <span>{Math.round(code.length / 1024)} KB</span>
                    <button type="button" onClick={() => dialog.current.close()}>
                        Close
                    </button>
                    <button type="button" onClick={onDownload}>
                        Download
                    </button>
                    <button type="button" className="primary" onClick={copy} aria-live="polite">
                        {status}
                    </button>
                </footer>
            </div>
        </dialog>
    );
}

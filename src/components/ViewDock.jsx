import { VIEWS } from '../stage/settings.js';

const GLYPHS = {
    front: <rect x="7" y="3" width="10" height="18" rx="2.4" />,
    left: <path d="M8 4.2 15.6 5.8q1.4.3 1.4 1.7v9q0 1.4-1.4 1.7L8 19.8q-1.6.3-1.6-1.4V5.6Q6.4 3.9 8 4.2Z" />,
    right: <path d="M16 4.2 8.4 5.800Q7 6.1 7 7.500v9q0 1.4 1.4 1.700L16 19.800q1.6.3 1.6-1.400V5.600q0-1.7-1.6-1.400Z" />,
    hero: <rect x="7" y="3.5" width="10" height="17" rx="2.4" transform="rotate(-22 12 12)" />,
    side: <rect x="10.4" y="3" width="3.2" height="18" rx="1.4" />,
    back: (
        <>
            <rect x="7" y="3" width="10" height="18" rx="2.4" />
            <path d="M9.3 6.200v.01M9.3 8.700v.01M11.7 7.450v.01" strokeWidth="2" />
        </>
    ),
};

const Icon = ({ children }) => (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        {children}
    </svg>
);

export default function ViewDock({ onView, onZoom, onSaveView, onResetView }) {
    return (
        <div className="dock" role="toolbar" aria-label="View">
            {Object.entries(VIEWS).map(([id, view]) => (
                <button key={id} type="button" title={view.label} aria-label={view.label} onClick={() => onView(view)}>
                    <Icon>{GLYPHS[id]}</Icon>
                </button>
            ))}
            <hr />
            <button type="button" className="zoom" title="Zoom out" aria-label="Zoom out" onClick={() => onZoom(1 / 1.2)}>
                <Icon>
                    <path d="M6 12h12" />
                </Icon>
            </button>
            <button type="button" className="zoom" title="Zoom in" aria-label="Zoom in" onClick={() => onZoom(1.2)}>
                <Icon>
                    <path d="M6 12h12M12 6v12" />
                </Icon>
            </button>
            <hr />
            <button type="button" className="text" title="Reset and embeds return to this view" onClick={onSaveView}>
                Set default
            </button>
            <button type="button" className="text" onClick={onResetView}>
                Reset
            </button>
        </div>
    );
}

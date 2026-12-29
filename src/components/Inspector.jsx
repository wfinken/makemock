import { useRef } from 'react';
import { RIGS } from '../stage/lighting.js';
import { SAMPLES } from '../lib/screen.js';
import { ColorField, Section, Segmented, Slider, Switch } from './controls.jsx';

const FINISHES = [
    ['Cosmic Orange', '#e8763a'],
    ['Deep Blue', '#34405e'],
    ['Silver', '#e2e4e1'],
    ['Space Black', '#343434'],
    ['Gold', '#fae7cf'],
    ['Deep Purple', '#594f63'],
    ['Sierra Blue', '#9bb5ce'],
];

const GRADIENTS = [
    ['Peach', '#ffd9bd', '#f3a77c', 160],
    ['Fog', '#f4f5f7', '#c3c9d2', 180],
    ['Lavender', '#a18cd1', '#fbc2eb', 120],
    ['Ocean', '#84fab0', '#8fd3f4', 120],
    ['Sunset', '#fa709a', '#fee140', 45],
    ['Lagoon', '#2193b0', '#6dd5ed', 135],
    ['Dusk', '#2b5876', '#4e4376', 160],
    ['Cherry', '#eb3349', '#f45c43', 90],
    ['Midnight', '#09203f', '#537895', 135],
    ['Ink', '#3b3d42', '#101113', 180],
];

const TABS = [
    ['screen', 'Screen'],
    ['body', 'Body'],
    ['scene', 'Scene'],
    ['motion', 'Motion'],
    ['export', 'Export'],
];

const percent = (n) => `${Math.round(n * 100)}%`;
const degrees = (n) => `${Math.round(n)}°`;
const times = (n) => `${n.toFixed(1)}×`;

export default function Inspector({ settings: s, set, image, onImage, onPickFile, tab, onTab, onResetAll, children }) {
    const file = useRef(null);
    const bind = (key) => ({ value: s[key], onChange: (value) => set({ [key]: value }) });

    return (
        <aside className="inspector" aria-label="Mockup settings">
            <nav className="tabs" aria-label="Settings sections">
                {TABS.map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>
                        {label}
                    </button>
                ))}
            </nav>

            <div className="sections">
                <Section id="screen" title="Screen" active={tab === 'screen'}>
                    <div className="picker">
                        <button type="button" className="upload" onClick={() => file.current.click()}>
                            <img src={image.url} alt="" />
                            <span>
                                <strong>Choose an image</strong>
                                <small>Or drop or paste one anywhere</small>
                            </span>
                        </button>
                        <input
                            ref={file}
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(event) => {
                                onPickFile(event.target.files[0]);
                                event.target.value = '';
                            }}
                        />
                        <div className="samples" role="group" aria-label="Sample screens">
                            {SAMPLES.map((sample) => (
                                <button
                                    key={sample.id}
                                    type="button"
                                    aria-pressed={image.url === sample.url}
                                    aria-label={`Sample: ${sample.label}`}
                                    title={sample.label}
                                    onClick={() => onImage(sample)}
                                >
                                    <img src={sample.url} alt="" />
                                </button>
                            ))}
                        </div>
                    </div>
                    <Segmented
                        label="Image fit"
                        options={[['cover', 'Fill'], ['contain', 'Fit'], ['stretch', 'Stretch']]}
                        {...bind('screenFit')}
                    />
                    <Slider label="Brightness" min={0} max={1.5} format={percent} {...bind('screenBrightness')} />
                    <Slider label="Reflections" min={0} max={2} format={percent} {...bind('reflections')} />
                    <Slider label="Matte glass" min={0} max={1} format={percent} {...bind('screenRoughness')} />
                    <Switch label="Dynamic Island" checked={s.island} onChange={(island) => set({ island })} />
                </Section>

                <Section id="body" title="Body" active={tab === 'body'}>
                    <div className="swatches" role="group" aria-label="Finish">
                        {FINISHES.map(([name, value]) => (
                            <button
                                key={value}
                                type="button"
                                title={name}
                                aria-label={name}
                                aria-pressed={s.color === value}
                                style={{ '--swatch': value }}
                                onClick={() => set({ color: value })}
                            />
                        ))}
                    </div>
                    <ColorField
                        label={FINISHES.find(([, value]) => value === s.color)?.[0] ?? 'Custom'}
                        {...bind('color')}
                    />
                </Section>

                <Section id="scene" title="Scene" active={tab === 'scene'}>
                    <Segmented
                        label="Frame"
                        options={[['native', 'Window'], ['9:16', '9:16'], ['1:1', '1:1'], ['4:3', '4:3'], ['16:9', '16:9']]}
                        {...bind('aspectRatio')}
                    />
                    <Segmented
                        label="Background"
                        options={[['gradient', 'Gradient'], ['solid', 'Solid'], ['transparent', 'None']]}
                        {...bind('backgroundType')}
                    />
                    {s.backgroundType === 'solid' && <ColorField label="Color" {...bind('backgroundColor')} />}
                    {s.backgroundType === 'gradient' && (
                        <>
                            <div className="gradients" role="group" aria-label="Gradient presets">
                                {GRADIENTS.map(([name, from, to, angle]) => (
                                    <button
                                        key={name}
                                        type="button"
                                        title={name}
                                        aria-label={name}
                                        aria-pressed={s.backgroundGradientStart === from && s.backgroundGradientEnd === to}
                                        style={{ background: `linear-gradient(${angle}deg, ${from}, ${to})` }}
                                        onClick={() =>
                                            set({
                                                backgroundGradientStart: from,
                                                backgroundGradientEnd: to,
                                                backgroundGradientAngle: angle,
                                            })
                                        }
                                    />
                                ))}
                            </div>
                            <div className="pair">
                                <ColorField label="From" {...bind('backgroundGradientStart')} />
                                <ColorField label="To" {...bind('backgroundGradientEnd')} />
                            </div>
                            <Slider label="Angle" min={0} max={360} step={1} format={degrees} {...bind('backgroundGradientAngle')} />
                        </>
                    )}
                    <Segmented
                        label="Light"
                        options={Object.entries(RIGS).map(([id, rig]) => [id, rig.label])}
                        {...bind('lightingPreset')}
                    />
                    <Slider label="Light direction" min={-180} max={180} step={1} format={degrees} {...bind('lightAngle')} />
                    <Slider label="Light strength" min={0.2} max={2} format={percent} {...bind('lightIntensity')} />
                    <Slider label="Shadow" min={0} max={1} format={percent} {...bind('shadowOpacity')} />
                    {s.shadowOpacity > 0 && (
                        <Slider label="Shadow softness" min={0} max={1} format={percent} {...bind('shadowSoftness')} />
                    )}
                    <Slider label="Perspective" min={8} max={60} step={1} format={degrees} {...bind('perspective')} />
                </Section>

                <Section id="motion" title="Motion" active={tab === 'motion'}>
                    <Segmented
                        label="Movement"
                        hideLabel
                        options={[['static', 'Still'], ['autoRotate', 'Spin'], ['bounceWiggle', 'Float'], ['parallax', 'Follow']]}
                        {...bind('movementType')}
                    />
                    {s.movementType === 'autoRotate' && (
                        <Slider label="Speed" min={0.1} max={5} step={0.1} format={times} {...bind('rotationSpeed')} />
                    )}
                    {s.movementType === 'bounceWiggle' && (
                        <>
                            <Slider label="Bounce speed" min={0.1} max={5} step={0.1} format={times} {...bind('bounceSpeed')} />
                            <Slider label="Bounce height" min={0} max={5} step={0.1} format={times} {...bind('bounceHeight')} />
                            <Slider label="Wiggle speed" min={0.1} max={5} step={0.1} format={times} {...bind('wiggleSpeed')} />
                            <Slider label="Wiggle amount" min={0} max={3} step={0.1} format={times} {...bind('wiggleIntensity')} />
                        </>
                    )}
                    {s.movementType === 'parallax' && <p className="hint">The phone turns toward the pointer.</p>}
                    <Switch
                        label="Drag to rotate"
                        checked={s.userInteraction}
                        onChange={(userInteraction) => set({ userInteraction })}
                    />
                    {s.userInteraction && (
                        <Switch
                            label="Snap back after dragging"
                            checked={s.autoSnapBack}
                            onChange={(autoSnapBack) => set({ autoSnapBack })}
                        />
                    )}
                </Section>
                <button type="button" className="reset-all" onClick={onResetAll}>
                    Reset all settings
                </button>
            </div>
            <div className="export" data-active={tab === 'export'}>
                {children}
            </div>
        </aside>
    );
}

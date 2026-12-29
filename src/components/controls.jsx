import { useId } from 'react';

export function Section({ id, title, active, children }) {
    return (
        <section id={`section-${id}`} className="section" data-active={active} aria-labelledby={`title-${id}`}>
            <h2 id={`title-${id}`}>{title}</h2>
            {children}
        </section>
    );
}

/** Radio group drawn as a segmented control. `options` is [value, label][]. */
export function Segmented({ label, value, options, onChange, hideLabel = false }) {
    const name = useId();
    return (
        <fieldset className="field">
            <legend className={hideLabel ? 'visually-hidden' : undefined}>{label}</legend>
            <div className="segmented">
                {options.map(([option, text]) => (
                    <label key={option}>
                        <input
                            type="radio"
                            name={name}
                            checked={value === option}
                            onChange={() => onChange(option)}
                        />
                        <span>{text}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export function Slider({ label, value, min, max, step = 0.05, format = String, onChange }) {
    const id = useId();
    const fill = ((value - min) / (max - min)) * 100;
    return (
        <div className="slider">
            <label htmlFor={id}>{label}</label>
            <output htmlFor={id}>{format(value)}</output>
            <input
                id={id}
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                aria-valuetext={format(value)}
                style={{ '--fill': `${fill}%` }}
                onChange={(event) => onChange(event.target.valueAsNumber)}
            />
        </div>
    );
}

export function Switch({ label, checked, onChange }) {
    return (
        <label className="switch">
            <span>{label}</span>
            <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        </label>
    );
}

export function ColorField({ label, value, onChange }) {
    return (
        <label className="color">
            <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
            <span>{label}</span>
            <code>{value}</code>
        </label>
    );
}

export function Select({ label, value, options, onChange }) {
    return (
        <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
            {options.map(([option, text]) => (
                <option key={option} value={option}>
                    {text}
                </option>
            ))}
        </select>
    );
}

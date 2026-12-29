import { DEFAULTS } from '../stage/settings.js';

const KEY = 'makemock:settings';

/** Saved settings over the defaults, ignoring anything unknown or mistyped. */
export function loadSettings() {
    const settings = { ...DEFAULTS };
    try {
        const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
        for (const key of Object.keys(DEFAULTS)) {
            if (typeof saved[key] === typeof DEFAULTS[key] && saved[key] !== null) settings[key] = saved[key];
        }
    } catch {
        // Storage is blocked or corrupt; the defaults are fine.
    }
    return settings;
}

export function saveSettings(settings) {
    try {
        localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
        // Private browsing or a full quota; settings just won't persist.
    }
}

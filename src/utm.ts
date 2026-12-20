// Where a new user came from: the utm_source / utm_medium / utm_campaign tags of our links
// (e.g. anotado.digital/?utm_source=instagram&utm_medium=reel). Saved on this device when the visitor
// first opens a tagged link, because the tags are lost when they move to /register. Sent with the sign-up.
// The API checks and cleans the values; here they are only kept short.

export type Utm = { source?: string, medium?: string, campaign?: string };

const STORAGE_KEY = "utm";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_LENGTH = 100;

// localStorage can throw (private mode, blocked storage): then nothing is saved and the page works the same.
// First touch wins: a later tagged link does not replace tags already saved.
export function captureUtm() {
    try {
        const params = new URLSearchParams(window.location.search);
        const source = params.get("utm_source")?.trim().slice(0, MAX_LENGTH);
        if (!source || getUtm()) return;

        const medium = params.get("utm_medium")?.trim().slice(0, MAX_LENGTH) || undefined;
        const campaign = params.get("utm_campaign")?.trim().slice(0, MAX_LENGTH) || undefined;
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ source, medium, campaign, savedAt: Date.now() }));
    } catch {
        // Not critical: the sign-up just has no source.
    }
}

// The saved tags, or undefined when there are none or they are older than 30 days (then they are removed).
export function getUtm(): Utm | undefined {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return undefined;

        const saved = JSON.parse(raw);
        if (typeof saved?.savedAt !== "number" || Date.now() - saved.savedAt > MAX_AGE_MS) {
            localStorage.removeItem(STORAGE_KEY);
            return undefined;
        }
        return { source: saved.source, medium: saved.medium, campaign: saved.campaign };
    } catch {
        return undefined;
    }
}

// After a sign-up: the tags belong to that account now.
export function clearUtm() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Ignore: same as above.
    }
}

import { useSyncExternalStore } from "react";

// Motion only when the person has not asked for less (prefers-reduced-motion) and the browser can tell when
// something is on screen (IntersectionObserver). Otherwise everything is shown in its final state at once.
const query = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

function subscribe(onChange: () => void) {
    query?.addEventListener("change", onChange);
    return () => query?.removeEventListener("change", onChange);
}

const getSnapshot = () => typeof IntersectionObserver !== "undefined" && !query?.matches;

export function useMotionAllowed() {
    return useSyncExternalStore(subscribe, getSnapshot);
}

// Smooth scrolling only with motion allowed (read at click time, no re-render needed).
export const prefersReducedMotion = () => Boolean(query?.matches);

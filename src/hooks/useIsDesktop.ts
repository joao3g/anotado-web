import { useSyncExternalStore } from "react";

// Same breakpoint as Tailwind `lg` (64rem = 1024px): from here the sidebar is always visible, below it is a drawer.
const QUERY = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
    const media = window.matchMedia(QUERY);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
}

export function useIsDesktop() {
    return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}

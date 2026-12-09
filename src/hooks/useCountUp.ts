import { useEffect, useState } from "react";

type Options = {
    start: boolean     // Starts counting when true (e.g. the element came into view)
    enabled: boolean   // false (reduced motion): the target at once, no counting
    durationMs?: number
    delayMs?: number
};

// Counts integer cents from 0 up to `targetCents` (ease-out). Only the progress is a float: every value shown is
// a whole number of cents, and the last frame is exactly `targetCents`. Format the result with formatMoney.
export function useCountUp(targetCents: number, options: Options) {
    const { start, enabled, durationMs = 1300, delayMs = 0 } = options;
    const [cents, setCents] = useState(0);

    useEffect(() => {
        if (!enabled || !start) return;

        let frame = 0;
        let startedAt: number | null = null;

        function step(time: number) {
            startedAt ??= time;
            const progress = Math.min(1, (time - startedAt) / durationMs);
            const eased = 1 - Math.pow(1 - progress, 3);
            setCents(progress < 1 ? Math.round(targetCents * eased) : targetCents);
            if (progress < 1) frame = requestAnimationFrame(step);
        }

        const timer = setTimeout(() => { frame = requestAnimationFrame(step); }, delayMs);
        return () => {
            clearTimeout(timer);
            cancelAnimationFrame(frame);
        };
    }, [targetCents, start, enabled, durationMs, delayMs]);

    return enabled ? cents : targetCents;
}

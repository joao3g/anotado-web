import { useEffect, useRef, useState } from "react";

type Options = {
    once?: boolean // Stay "in view" after the first time (reveal on scroll). false = follows the element (pause loops off screen).
    threshold?: number
    rootMargin?: string
};

// true while the element is on screen. Without IntersectionObserver it is always true, so content is never left hidden.
export function useInView<T extends Element>(options: Options = {}) {
    const { once = true, threshold = 0.2, rootMargin } = options;
    const ref = useRef<T>(null);
    const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");

    useEffect(() => {
        const element = ref.current;
        if (!element || typeof IntersectionObserver === "undefined") return;

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setInView(true);
                if (once) observer.disconnect();
            } else if (!once) {
                setInView(false);
            }
        }, { threshold, rootMargin });

        observer.observe(element);
        return () => observer.disconnect();
    }, [once, threshold, rootMargin]);

    return [ref, inView] as const;
}

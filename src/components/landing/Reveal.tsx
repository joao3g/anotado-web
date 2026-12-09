import { createElement } from "react";
import { useInView } from "../../hooks/useInView";

type RevealProps = {
    as?: "div" | "li" | "article" | "figure"
    delayMs?: number // Stagger next to its neighbours
    className?: string
    children: React.ReactNode
} & Omit<React.HTMLAttributes<HTMLElement>, "className" | "children">;

// A block that rises in when it scrolls into view. The [data-in] it sets also starts the animations inside it
// (bars, timeline: see landing.css). Never nest one Reveal in another: the inner animations would follow the outer one.
export function Reveal({ as = "div", delayMs, className, children, style, ...rest }: RevealProps) {
    const [ref, inView] = useInView<HTMLElement>();
    return createElement(as, {
        ...rest,
        ref,
        className,
        "data-reveal": "",
        "data-in": inView ? "" : undefined,
        style: delayMs ? { ...style, "--delay": `${delayMs}ms` } : style,
    }, children);
}

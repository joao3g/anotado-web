type ButtonVariants =
    | "primary"   // The one main action of a screen
    | "secondary" // Other actions next to it (Cancelar)
    | "outline"   // A main-looking action that must not compete with the page's primary one
    | "ghost"     // Light actions inside cards and lists
    | "danger"    // Destructive confirm (Excluir)

export type ButtonProps = {
    children: React.ReactNode
    variant: ButtonVariants
    onClick?: React.MouseEventHandler
    disabled?: boolean
    type?: "button" | "submit" // Set "submit" inside a <form>; not set = browser default (as before)
    // Where focus starts when the button is inside a Modal (e.g. "Cancelar" in a delete dialog).
    autoFocusInModal?: boolean
    describedBy?: string // aria-describedby: e.g. the reason a disabled button can't be used
}

// Same height for every variant: 44px on phones (touch target), 40px from md up.
const base = "inline-flex items-center justify-center gap-2 h-11 md:h-10 px-4 rounded-full cursor-pointer w-full text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 disabled:pointer-events-none";

const variants: Record<ButtonVariants, string> = {
    primary: "text-brand-cream bg-brand hover:bg-brand/90 font-[500] shadow-sm",
    secondary: "text-ink bg-white border-1 border-slate-200 hover:bg-neutral-100",
    outline: "text-brand bg-white border-1 border-brand/40 hover:bg-brand/10 font-[500]",
    ghost: "text-ink hover:bg-neutral-100",
    // Darker on hover, not see-through: fading would drop the text contrast.
    danger: "text-snow bg-danger hover:brightness-90 font-[500]",
};

export function Button(props: ButtonProps) {
    return (
        <button
            className={`${base} ${variants[props.variant]}`}
            disabled={props.disabled}
            onClick={props.onClick}
            type={props.type}
            data-autofocus={props.autoFocusInModal ? "" : undefined}
            aria-describedby={props.describedBy}
        >
            {props.children}
        </button>
    )
}

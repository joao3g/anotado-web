import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

type ModalProps = {
    title: React.ReactNode
    description?: React.ReactNode
    icon?: React.ReactNode // Shown above the title (e.g. the warning icon of a confirm dialog)
    onClose: () => void
    // Given: the card is a <form>, so Enter in a field submits it (the main button must be type="submit").
    onSubmit?: (event: React.FormEvent) => void
    // Forms default to false: a stray tap outside must not throw away what was typed.
    closeOnBackdrop?: boolean
    size?: "md" | "xl"
    // false: open on the dialog itself, not on the first field. Edit forms use it so a phone does not open
    // its keyboard over half the form before the person has read it. Default true.
    focusFirstField?: boolean
    children: React.ReactNode
}

// Open modals, oldest first. Esc and Tab act only on the last one (a modal can open another, e.g. "Conferir fatura" → nova despesa).
const openModals: string[] = [];

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Shared dialog frame: role="dialog" + aria-modal + title link for screen readers, Esc closes,
// focus moves into the dialog, stays inside while it is open (Tab wraps), and goes back to the opening button on close.
export function Modal(props: ModalProps) {
    const id = useId();
    const titleId = `${id}-title`;
    const descriptionId = `${id}-description`;
    const dialogRef = useRef<HTMLElement>(null);
    // Latest onClose without re-running the effect (callers pass a new arrow function on every render).
    const onCloseRef = useRef(props.onClose);
    useEffect(() => { onCloseRef.current = props.onClose; });
    // Read once, when the dialog opens.
    const focusFirstField = props.focusFirstField ?? true;

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        openModals.push(id);

        const dialog = dialogRef.current;
        // A marked element first (e.g. "Cancelar" in a delete dialog), then the first field (forms),
        // otherwise the dialog itself: a confirm dialog never starts on the red button.
        const firstField = dialog?.querySelector<HTMLElement>("[data-autofocus]")
            ?? (focusFirstField ? dialog?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea") : null);
        (firstField ?? dialog)?.focus();

        function handleKeyDown(event: KeyboardEvent) {
            if (openModals[openModals.length - 1] !== id || !dialog) return;

            if (event.key === "Escape") {
                event.stopPropagation();
                onCloseRef.current();
                return;
            }

            if (event.key === "Tab") {
                const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(element => element.offsetParent !== null);
                if (!focusable.length) return event.preventDefault();

                const first = focusable[0], last = focusable[focusable.length - 1];
                const outside = !dialog.contains(document.activeElement);
                if (event.shiftKey && (document.activeElement === first || outside)) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && (document.activeElement === last || outside)) { event.preventDefault(); first.focus(); }
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            openModals.splice(openModals.indexOf(id), 1);
            // Back to the button that opened it (if it still exists, e.g. not inside a closed menu).
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, [id, focusFirstField]);

    const cardProps = {
        ref: dialogRef as React.RefObject<never>,
        role: "dialog",
        "aria-modal": true,
        "aria-labelledby": titleId,
        "aria-describedby": props.description ? descriptionId : undefined,
        tabIndex: -1,
        // Phones: a bottom sheet (full width, rounded top, slides up), easier to reach with a thumb.
        // From sm up: the centered card, as before.
        className: `flex flex-col gap-4 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] w-full rounded-t-2xl animate-sheet-in border-t-1 border-slate-200 sm:border-0 sm:pb-6 sm:w-[calc(100%-2rem)] sm:rounded-2xl sm:animate-none ${props.size === "md" ? "sm:max-w-md" : "sm:max-w-xl"} max-h-[90dvh] overflow-y-auto outline-none`,
    };

    const closeButton = (
        <button
            type="button"
            aria-label="Fechar"
            className="flex justify-center items-center size-11 -mt-2 -mr-2 shrink-0 rounded-full text-ink hover:bg-slate-200/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
            onClick={props.onClose}
        >
            <X size={20} />
        </button>
    );

    const titleBlock = (
        <div className="flex flex-col min-w-0">
            <h2 id={titleId} className={props.icon ? "text-lg font-[600]" : "text-xl font-[600]"}>{props.title}</h2>
            {props.description ?
                <span id={descriptionId} className={props.icon ? "text-sm text-neutral-600" : "text-xs text-neutral-600"}>{props.description}</span>
                : null}
        </div>
    );

    const content = (
        <>
            {props.icon ?
                <>
                    <div className="flex justify-between items-start">{props.icon}{closeButton}</div>
                    {titleBlock}
                </>
                :
                <div className="flex justify-between items-start gap-3">{titleBlock}{closeButton}</div>
            }
            {props.children}
        </>
    );

    return (
        <div
            className="fixed inset-0 z-900 bg-black/60 flex items-end sm:items-center justify-center"
            // mousedown, not click: selecting text in a field and releasing outside must not close the form.
            onMouseDown={(event) => {
                if (props.closeOnBackdrop && event.target === event.currentTarget) props.onClose();
            }}
        >
            {props.onSubmit ?
                <form {...cardProps} onSubmit={props.onSubmit} noValidate>{content}</form>
                : <div {...cardProps}>{content}</div>}
        </div>
    );
}

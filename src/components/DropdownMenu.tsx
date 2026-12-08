import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { MoreOptionButton } from "./Input";

export type DropdownMenuItem =
    | { label: string, icon?: React.ReactNode, onSelect: () => void, destructive?: boolean }
    | "separator";

type DropdownMenuProps = {
    label: string // Trigger's screen reader text: "Mais opções para Aluguel"
    items: DropdownMenuItem[]
    // A text button ("Alterar foto ▾") instead of "⋯". The menu then opens aligned to its left edge.
    trigger?: { text: string, icon?: React.ReactNode, disabled?: boolean }
}
const GAP = 4;

// The "⋯" menu of a row or card (shadcn DropdownMenu behavior, no library):
// opens under the button (above it when there is no room), focus moves to the first item,
// ↑/↓/Home/End move, Enter/Space choose, Esc or Tab close, a click outside closes,
// and focus goes back to the "⋯" button (a dialog opened from an item returns focus there too).
export function DropdownMenu(props: DropdownMenuProps) {
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState<{ left: number, top: number }>();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const menuId = useId();

    function itemButtons() {
        return [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    }

    function close(returnFocus = true) {
        setOpen(false);
        setPosition(undefined);
        if (returnFocus) triggerRef.current?.focus();
    }

    // Place it once it is rendered (its height depends on the items). Fixed position: works inside scrolling lists.
    useLayoutEffect(() => {
        if (!open || !triggerRef.current || !menuRef.current) return;
        const trigger = triggerRef.current.getBoundingClientRect();
        const height = menuRef.current.offsetHeight;
        const width = menuRef.current.offsetWidth; // At least w-44; wider when an item needs it
        const wanted = props.trigger ? trigger.left : trigger.right - width;
        const left = Math.min(Math.max(8, wanted), window.innerWidth - width - 8);
        const below = trigger.bottom + GAP;
        const top = below + height > window.innerHeight - 8 ? Math.max(8, trigger.top - GAP - height) : below;
        setPosition({ left, top });
    }, [open, props.trigger]);

    // Focus the first item once the menu is placed (it is hidden until then, and hidden elements can't take focus).
    useEffect(() => {
        if (open && position) itemButtons()[0]?.focus();
    }, [open, position]);

    useEffect(() => {
        if (!open) return;

        function handlePointerDown(event: MouseEvent) {
            const target = event.target as Node;
            if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
            close(false);
        }
        // The menu is fixed: if the page scrolls or resizes it would float away from its button.
        function handleMove() { close(false); }

        document.addEventListener("mousedown", handlePointerDown);
        window.addEventListener("resize", handleMove);
        window.addEventListener("scroll", handleMove, true);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            window.removeEventListener("resize", handleMove);
            window.removeEventListener("scroll", handleMove, true);
        };
    }, [open]);

    function handleKeyDown(event: React.KeyboardEvent) {
        const buttons = itemButtons();
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const focusAt = (i: number) => buttons[(i + buttons.length) % buttons.length]?.focus();

        switch (event.key) {
            case "ArrowDown": event.preventDefault(); focusAt(index + 1); break;
            case "ArrowUp": event.preventDefault(); focusAt(index - 1); break;
            case "Home": event.preventDefault(); focusAt(0); break;
            case "End": event.preventDefault(); focusAt(buttons.length - 1); break;
            // stopPropagation: Esc must close only the menu, not a dialog behind it.
            case "Escape": event.preventDefault(); event.stopPropagation(); close(); break;
            case "Tab": event.preventDefault(); close(); break;
        }
    }

    return (
        <>
            {props.trigger ?
                <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={open}
                    aria-controls={open ? menuId : undefined}
                    disabled={props.trigger.disabled}
                    className="inline-flex items-center justify-center gap-2 h-11 md:h-10 px-4 rounded-full text-sm font-[500] text-brand bg-white border-1 border-brand/40 hover:bg-brand/10 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 disabled:pointer-events-none"
                    onClick={() => open ? close() : setOpen(true)}
                >
                    {props.trigger.icon}
                    {props.trigger.text}
                    <ChevronDown size={16} aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
                </button>
                :
                <MoreOptionButton
                    ref={triggerRef}
                    label={props.label}
                    expanded={open}
                    controls={open ? menuId : undefined}
                    onClick={() => open ? close() : setOpen(true)}
                />}

            {open ?
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label={props.label}
                    className="fixed z-999 flex flex-col min-w-44 w-max p-1 bg-white border-1 border-slate-200 rounded-2xl shadow-lg"
                    // Hidden for the one frame before it is measured, so it never flashes at the wrong spot.
                    style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: "hidden" }}
                    onKeyDown={handleKeyDown}
                >
                    {props.items.map((item, index) => item === "separator" ?
                        <div key={`separator-${index}`} role="separator" className="h-px my-1 mx-2 bg-slate-200" />
                        :
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            tabIndex={-1}
                            className={`flex items-center gap-2 h-11 md:h-9 px-3 rounded-xl text-sm text-left whitespace-nowrap cursor-pointer outline-none hover:bg-neutral-100 focus-visible:bg-neutral-100 ${item.destructive ? "text-red-600" : "text-ink"}`}
                            onClick={() => {
                                // Focus back on "⋯" first: a dialog opened by the item remembers it and returns there on close.
                                close();
                                item.onSelect();
                            }}
                        >
                            {item.icon}
                            {item.label}
                        </button>
                    )}
                </div>
                : null}
        </>
    );
}

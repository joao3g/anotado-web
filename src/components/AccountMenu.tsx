import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { ChevronsUpDown, LogOut, MessageSquareWarning, Moon, Settings, Users } from "lucide-react";
import { Avatar } from "./Avatar";
import { useAuth } from "../hooks/useAuth";
import { isDarkMode, setDarkMode, subscribeToDarkMode } from "../theme";
import { ReportProblemModal } from "./modals/ReportProblemModal";
import { planName } from "../api/types/plan";

type AccountMenuProps = {
    // "sidebar": the profile row at the bottom of the side menu, opens upward.
    // "topbar": the avatar in the phone top bar, opens downward, aligned right.
    placement: "sidebar" | "topbar"
    onBeforeNavigate?: () => void // E.g. close the phone drawer before leaving the page
}

const ITEM = "flex items-center gap-3 w-full h-11 md:h-10 px-3 rounded-xl text-sm font-[500] text-left cursor-pointer outline-none";

// Account options: header (name, email, family), Configurações, Modo escuro, Reportar problema, then Sair (red, last).
// Keyboard like the "⋯" menus: focus moves to the first item, ↑/↓/Home/End move, Esc or Tab close,
// focus returns to the button. Closes on a click outside and after choosing an option.
export function AccountMenu(props: AccountMenuProps) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    // Follows the toggle and, while no choice is saved, the phone/PC setting.
    const dark = useSyncExternalStore(subscribeToDarkMode, isDarkMode);

    function items() {
        return [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role^=menuitem]") ?? [])];
    }

    function close(returnFocus = true) {
        setOpen(false);
        if (returnFocus) triggerRef.current?.focus();
    }

    useEffect(() => {
        if (!open) return;
        items()[0]?.focus();

        function handlePointerDown(event: PointerEvent) {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        }

        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [open]);

    function handleKeyDown(event: React.KeyboardEvent) {
        const buttons = items();
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const focusAt = (i: number) => buttons[(i + buttons.length) % buttons.length]?.focus();

        switch (event.key) {
            case "ArrowDown": event.preventDefault(); focusAt(index + 1); break;
            case "ArrowUp": event.preventDefault(); focusAt(index - 1); break;
            case "Home": event.preventDefault(); focusAt(0); break;
            case "End": event.preventDefault(); focusAt(buttons.length - 1); break;
            // stopPropagation: inside the phone drawer, Esc closes only this menu, not the drawer.
            case "Escape": event.preventDefault(); event.stopPropagation(); close(); break;
            case "Tab": event.preventDefault(); close(); break;
        }
    }

    function goTo(path: string) {
        setOpen(false);
        props.onBeforeNavigate?.();
        navigate(path);
    }

    function handleLogout() {
        setOpen(false);
        props.onBeforeNavigate?.();
        navigate("/login");
        logout();
    }

    const sidebar = props.placement === "sidebar";

    return (
        <div ref={rootRef} className={sidebar ? "relative w-full p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t-1 border-slate-200" : "relative"}>
            {open ?
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label="Opções da conta"
                    onKeyDown={handleKeyDown}
                    className={`absolute z-50 overflow-hidden bg-white border-1 border-slate-200 rounded-2xl shadow-lg ${sidebar ? "bottom-full left-3 right-3 mb-2" : "top-full right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)]"}`}
                >
                    <div className="flex items-center gap-3 p-4 bg-linear-to-t from-brand/5 to-white">
                        <Avatar name={user?.name} avatar={user?.avatar} />
                        <div className="flex flex-col min-w-0">
                            <span className="text-sm font-[600] text-ink truncate">{user?.name}</span>
                            <span className="text-xs text-neutral-600 truncate">{user?.email}</span>
                            {user?.group ?
                                <span className="flex items-center gap-1 mt-0.5 text-[11px] text-brand truncate">
                                    <Users size={12} className="shrink-0" />
                                    <span className="truncate">{user.group.title}</span>
                                    {user.group.plan ? <span className="shrink-0">{`· ${planName(user.group.plan)}`}</span> : null}
                                </span>
                                : null}
                        </div>
                    </div>

                    <div className="p-1.5 border-t-1 border-slate-200">
                        <button role="menuitem" tabIndex={-1} className={`${ITEM} text-neutral-700 hover:bg-neutral-100 hover:text-ink focus-visible:bg-neutral-100`} onClick={() => goTo("/settings")}>
                            <Settings size={16} />
                            Configurações
                        </button>

                        {/* Stays open after the switch, so the user sees the change. Saved on this device only.
                            The knob position (not only the color) shows the state. */}
                        <button
                            role="menuitemcheckbox"
                            aria-checked={dark}
                            tabIndex={-1}
                            className={`${ITEM} text-neutral-700 hover:bg-neutral-100 hover:text-ink focus-visible:bg-neutral-100`}
                            onClick={() => setDarkMode(!dark)}
                        >
                            <Moon size={16} />
                            <span className="flex-1">Modo escuro</span>
                            <span className={`flex items-center w-9 h-5 p-0.5 rounded-full transition-colors ${dark ? "bg-brand" : "bg-slate-200"}`}>
                                <span className={`size-4 rounded-full bg-snow shadow-sm transition-transform ${dark ? "translate-x-4" : ""}`} />
                            </span>
                        </button>

                        <button role="menuitem" tabIndex={-1} className={`${ITEM} text-neutral-700 hover:bg-neutral-100 hover:text-ink focus-visible:bg-neutral-100`} onClick={() => { setOpen(false); setReportOpen(true); }}>
                            <MessageSquareWarning size={16} />
                            Reportar problema
                        </button>
                    </div>

                    <div className="p-1.5 border-t-1 border-slate-200">
                        <button role="menuitem" tabIndex={-1} className={`${ITEM} text-red-600 hover:bg-red-50 focus-visible:bg-red-50`} onClick={handleLogout}>
                            <LogOut size={16} />
                            Sair
                        </button>
                    </div>
                </div>
                : null}

            {sidebar ?
                <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={open}
                    aria-label="Abrir opções da conta"
                    className={`flex items-center gap-3 w-[calc(100%+1rem)] p-2 -m-2 rounded-2xl text-left cursor-pointer hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-brand ${open ? "bg-neutral-100" : ""}`}
                    onClick={() => open ? close() : setOpen(true)}
                >
                    <Avatar name={user?.name} avatar={user?.avatar} />
                    <div className="flex flex-col flex-1 min-w-0">
                        <span className="text-ink text-[14px] font-[500] truncate">{user?.name}</span>
                        <span className="text-neutral-600 text-[11px]/3 truncate">{user?.email}</span>
                    </div>
                    <ChevronsUpDown size={16} className="shrink-0 text-neutral-500" />
                </button>
                :
                <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={open}
                    aria-label="Abrir opções da conta"
                    className="flex justify-center items-center size-11 rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                    onClick={() => open ? close() : setOpen(true)}
                >
                    <Avatar name={user?.name} avatar={user?.avatar} />
                </button>
            }

            {/* Portal: the phone drawer uses translate-x, which would trap a fixed modal inside the 280px menu. */}
            {reportOpen ? createPortal(<ReportProblemModal onClose={() => setReportOpen(false)} />, document.body) : null}
        </div>
    );
}

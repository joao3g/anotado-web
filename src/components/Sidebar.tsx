import {
    LayoutDashboard,
    BanknoteArrowDown,
    BanknoteArrowUp,
    Plus,
    Tags,
    Repeat,
    CreditCard
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useIsDesktop } from "../hooks/useIsDesktop";
import { AddOrEditExpenseModal } from "./modals/AddOrEditExpenseModal";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { invalidateAfterExpenseChange } from "../queries/expenses";
import { BackToCurrentMonth, MonthSelector } from "./MonthSelector";
import { AccountMenu } from "./AccountMenu";
import { planName, type GroupPlan } from "../api/types/plan";

const NAV_ITEMS = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/incomes", label: "Entradas", icon: BanknoteArrowUp },
    { path: "/expenses", label: "Despesas", icon: BanknoteArrowDown },
    { path: "/recurrences", label: "Recorrências", icon: Repeat },
    { path: "/cards", label: "Cartões", icon: CreditCard },
    { path: "/categories", label: "Categorias", icon: Tags },
];

// Pages where adding an expense is the main action: the floating "+" (phones) and a filled sidebar button (desktop).
// Elsewhere each page has its own main button, so the sidebar one is outline (one filled button per screen).
const EXPENSE_FIRST_PATHS = ["/dashboard", "/expenses"];

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

type SidebarProps = {
    // Drawer state on small screens (< lg). On lg and up the sidebar is always visible.
    open: boolean
    onClose: () => void
    // Used by the swipe gesture (useDrawerSwipe) to move them while dragging
    navRef?: React.RefObject<HTMLElement | null>
    backdropRef?: React.Ref<HTMLDivElement>
}

export function Sidebar({ navRef, backdropRef, ...props }: SidebarProps) {
    const [expenseModalOpen, setExpenseModalOpen] = useState(false);
    const { user } = useAuth();
    const { pathname } = useLocation();
    const isDesktop = useIsDesktop();
    // Below lg the sidebar is a drawer: a modal dialog while open, out of the Tab order while closed (it is off screen).
    const drawerOpen = !isDesktop && props.open;
    const drawerClosed = !isDesktop && !props.open;
    // Latest onClose without re-running the effect below (AppLayout passes a new function on every render,
    // and re-running it would pull focus back to the first link while the user is moving around the drawer).
    const onCloseRef = useRef(props.onClose);
    useEffect(() => { onCloseRef.current = props.onClose; });

    // Drawer open: focus moves in, Tab stays inside, Esc closes. (AppLayout returns focus to the menu button.)
    useEffect(() => {
        const nav = navRef?.current;
        if (!drawerOpen || !nav) return;

        // Visible elements only: the desktop "Adicionar despesa" and month control are hidden on phones.
        const visibleFocusable = () => [...nav.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(element => element.offsetParent !== null);
        visibleFocusable()[0]?.focus();

        function handleKeyDown(event: KeyboardEvent) {
            // A form or the report dialog opened from the drawer handles its own keys.
            if (!nav || document.querySelector("[role=dialog][aria-modal=true]:not(nav)")) return;

            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current();
                return;
            }

            if (event.key === "Tab") {
                const focusable = visibleFocusable();
                if (!focusable.length) return;
                const first = focusable[0], last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [drawerOpen, navRef]);

    function openExpenseModal() {
        props.onClose();
        setExpenseModalOpen(true);
    }

    function handleNewExpense() {
        setExpenseModalOpen(false);
        invalidateAfterExpenseChange(); // Also the Dashboard charts, which this used to skip
    }

    const expenseFirst = EXPENSE_FIRST_PATHS.includes(pathname);

    return (
        <>
            {expenseModalOpen ?
                <AddOrEditExpenseModal
                    onClose={() => {
                        setExpenseModalOpen(false);
                    }}
                    onSuccess={handleNewExpense}
                />
                : null}

            {/* Mobile only: backdrop that closes the drawer. Always rendered (invisible and click-through
                when closed) so it can fade in while the drawer is dragged open. */}
            <div
                ref={backdropRef}
                className={`lg:hidden fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 ${props.open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
                onClick={props.onClose}
            />

            {/* Mobile only: floating "add expense" button, on the pages where adding an expense is the main action */}
            {expenseFirst ?
                <button
                    type="button"
                    aria-label="Adicionar despesa"
                    className="lg:hidden fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex justify-center items-center size-14 rounded-full cursor-pointer text-brand-cream bg-brand shadow-brand/25 shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    onClick={openExpenseModal}
                >
                    <Plus size={24} strokeWidth={2.5} />
                </button>
                : null}

            <nav
                ref={navRef}
                aria-label="Menu principal"
                role={drawerOpen ? "dialog" : undefined}
                aria-modal={drawerOpen ? true : undefined}
                inert={drawerClosed}
                className={`fixed inset-y-0 left-0 z-50 flex flex-col justify-between w-70 max-w-[85vw] h-dvh overflow-y-auto bg-white border-r-1 border-slate-200 transition-transform duration-200 lg:translate-x-0 ${props.open ? "translate-x-0" : "-translate-x-full"}`}
            >
                <div className="w-full">
                    {/* Logo, name and the family (context, not an action): one line, cut with "…" when long. */}
                    <div className="flex items-center gap-3 px-6 h-20 w-full mt-[env(safe-area-inset-top)]">
                        <Icon />
                        <div className="flex flex-col min-w-0">
                            <span className="text-ink text-[16px] font-[600]">Anotado</span>
                            {user?.group?.title ?
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-xs text-neutral-600 truncate" title={user.group.title}>{user.group.title}</span>
                                    <PlanPill plan={user.group.plan} onClick={props.onClose} />
                                </div>
                                : null}
                        </div>
                    </div>

                    {/* Hidden below lg: the floating "+" adds expenses there (on Dashboard and Despesas) */}
                    <div className="hidden lg:block px-6 py-2">
                        <Button variant={expenseFirst ? "primary" : "outline"} onClick={openExpenseModal}>
                            <Plus size={16} strokeWidth={3} />
                            Adicionar despesa
                        </Button>
                    </div>

                    {/* Hidden below lg: the top bar has the same month control */}
                    <div className="hidden lg:flex flex-col items-center gap-1 px-4 pt-3 pb-1">
                        <MonthSelector />
                        <BackToCurrentMonth />
                    </div>

                    <ul className="flex flex-col gap-1 px-4 py-4">
                        {NAV_ITEMS.map(item => {
                            const active = pathname === item.path;
                            return (
                                <li key={item.path}>
                                    {/* Real links: open in a new tab works, and screen readers hear "link, current page". */}
                                    <Link
                                        to={item.path}
                                        aria-current={active ? "page" : undefined}
                                        onClick={props.onClose}
                                        className={`flex items-center gap-2 h-11 md:h-10 px-4 rounded-full text-sm focus-visible:outline-2 focus-visible:outline-brand ${active ? "bg-brand/10 text-brand font-[600]" : "text-neutral-600 hover:text-ink hover:bg-neutral-100"}`}
                                    >
                                        <item.icon size={16} />
                                        {item.label}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <AccountMenu placement="sidebar" onBeforeNavigate={props.onClose} />
            </nav>
        </>
    )
}

// The family's plan next to its name: quiet, and a link to the plan details. Nothing while the plan is unknown
// (never a guessed "Grátis": a founder must not see it flash). The pseudo element makes the touch area 44px tall.
function PlanPill(props: { plan?: GroupPlan, onClick: () => void }) {
    if (!props.plan) return null;
    const name = planName(props.plan);
    const premium = props.plan.tier === "PREMIUM";

    return (
        <Link
            to="/settings/family#plano"
            aria-label={`Plano ${name}. Ver detalhes do plano`}
            onClick={props.onClick}
            className={`relative shrink-0 rounded-full px-2 py-0.5 text-[11px] font-[600] after:absolute after:-inset-x-1 after:-inset-y-3.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-brand ${premium ? "bg-brand/10 text-brand" : "bg-neutral-100 text-neutral-700"}`}
        >
            {name}
        </Link>
    );
}

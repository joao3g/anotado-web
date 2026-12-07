import {
    LayoutDashboard,
    BanknoteArrowDown,
    BanknoteArrowUp,
    Plus,
    Tags,
    Users,
    Repeat,
    CreditCard
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useDate } from "../hooks/useDate";
import { useLocation, useNavigate } from "react-router";
import { useState } from "react";
import { AddOrEditExpenseModal } from "./modals/AddOrEditExpenseModal";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { queryClient } from "../Routes";
import { expensesByMonthQuery } from "../queries/expenses";
import { MonthSelector } from "./MonthSelector";
import { AccountMenu } from "./AccountMenu";

// The current page is marked with aria-current, not `disabled`: a disabled button is skipped by the keyboard
// and announced as "unavailable" by screen readers.
function SidebarButton({ active, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
    return (
        <button
            type="button"
            aria-current={active ? "page" : undefined}
            className={`px-4 py-2 font-[400] rounded-full cursor-pointer w-full focus-visible:outline-2 focus-visible:outline-brand ${active ? "bg-brand/10 text-brand" : "text-neutral-600 bg-transparent hover:text-ink hover:bg-neutral-100/70"}`}
            {...props}
        >
            {props.children}
        </button>
    )
}

const NAV_ITEMS = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/incomes", label: "Entradas", icon: BanknoteArrowUp },
    { path: "/expenses", label: "Despesas", icon: BanknoteArrowDown },
    { path: "/recurrences", label: "Recorrências", icon: Repeat },
    { path: "/cards", label: "Cartões", icon: CreditCard },
    { path: "/categories", label: "Categorias", icon: Tags },
];

// Pages where the floating "+" (new expense) is the main action. Elsewhere each page has its own main button.
const FLOATING_ADD_PATHS = ["/dashboard", "/expenses"];

type SidebarProps = {
    // Drawer state on small screens (< lg). On lg and up the sidebar is always visible.
    open: boolean
    onClose: () => void
    // Used by the swipe gesture (useDrawerSwipe) to move them while dragging
    navRef?: React.Ref<HTMLElement>
    backdropRef?: React.Ref<HTMLDivElement>
}

export function Sidebar({ navRef, backdropRef, ...props }: SidebarProps) {
    const [expenseModalOpen, setExpenseModalOpen] = useState(false);

    const authContext = useAuth();

    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { currentDate } = useDate();

    function logout() {
        props.onClose();
        navigate("/");
        authContext.logout();
    }

    // Navigates and closes the mobile drawer.
    function goTo(path: string) {
        props.onClose();
        navigate(path);
    }

    function openExpenseModal() {
        props.onClose();
        setExpenseModalOpen(true);
    }

    function handleNewExpense() {
        setExpenseModalOpen(false);
        queryClient.refetchQueries({ queryKey: [expensesByMonthQuery(currentDate).queryKey[0]] });
        queryClient.invalidateQueries({ queryKey: ['carryover'] }); // A new expense can change what was left in earlier months
    }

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
            {FLOATING_ADD_PATHS.includes(pathname) ?
            <button
                type="button"
                aria-label="Adicionar despesa"
                className="lg:hidden fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex justify-center items-center size-14 rounded-full cursor-pointer text-brand-cream bg-brand shadow-brand/25 shadow-lg"
                onClick={openExpenseModal}
            >
                <Plus size={24} strokeWidth={2.5} />
            </button>
            : null}

            <nav
                ref={navRef}
                className={`fixed inset-y-0 left-0 z-50 flex flex-col justify-between items-center w-70 h-dvh overflow-y-auto bg-white border-r-1 border-slate-200 transition-transform duration-200 lg:translate-x-0 ${props.open ? "translate-x-0" : "-translate-x-full"}`}
            >
                <div className="w-full">
                    <div className="flex justify-start items-center gap-2 px-6 h-20 w-full mt-[env(safe-area-inset-top)]">
                        <Icon />
                        <span className="text-ink text-[16px] font-[600]">Anotado</span>
                    </div>

                    {/* Hidden below lg: the floating "+" button adds expenses there */}
                    <div className="hidden lg:block px-6 py-2">
                        <Button variant="primary" onClick={openExpenseModal}>
                            <div className="flex items-center gap-2">
                                <Plus size={16} strokeWidth={3} />
                                <span>Adicionar despesa</span>
                            </div>
                        </Button>
                    </div>

                    {/* Hidden below lg: the top bar has the same month selector */}
                    <div className="hidden lg:block">
                        <MonthSelector />
                    </div>

                    <div className="flex flex-col font-semibold py-4 px-4 gap-2">
                        {NAV_ITEMS.map(item => (
                            <SidebarButton key={item.path} active={pathname === item.path} onClick={() => goTo(item.path)}>
                                <div className="flex gap-2 items-center">
                                    <item.icon size={16} />
                                    <span className="text-sm">{item.label}</span>
                                </div>
                            </SidebarButton>
                        ))}
                    </div>
                </div>

                <div className="w-full">
                    <div className="flex gap-2 m-4 p-4 border-1 border-slate-200 rounded-2xl bg-brand/5">
                        <div className="flex justify-center items-center rounded-full size-8 bg-brand/10 text-brand">
                            <Users size={16} />
                        </div>

                        <div className="flex flex-col">
                            <span className="text-ink text-[12px] font-[500]">{authContext.user?.group?.title}</span>
                            <span className="text-neutral-600 text-xs">{authContext.user?.group?.totalMembers} membro{authContext.user?.group?.totalMembers === 1 ? "" : "s"}</span>
                        </div>
                    </div>


                    <AccountMenu onNavigate={goTo} onLogout={logout} />
                </div>
            </nav>
        </>
    )
}
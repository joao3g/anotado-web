import { Menu } from "lucide-react";
import { BackToCurrentMonth, MonthSelector } from "./MonthSelector";
import { AccountMenu } from "./AccountMenu";
import { useDate } from "../hooks/useDate";
import { isCurrentMonth } from "../utils";

type MobileTopBarProps = {
    onMenuClick: () => void
    menuButtonRef?: React.Ref<HTMLButtonElement> // Focus comes back here when the drawer closes
    drawerOpen: boolean
}

// Top bar for small screens (< lg): [Menu] [‹ month ›] [Avatar]. Each control has one job:
// the menu button opens the drawer, the avatar opens the account menu.
export function MobileTopBar({ menuButtonRef, ...props }: MobileTopBarProps) {
    const { currentDate } = useDate();

    return (
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b-1 border-slate-200 pt-[env(safe-area-inset-top)]">
            <div className="flex justify-between items-center gap-1 h-14 px-1.5">
                <button
                    ref={menuButtonRef}
                    type="button"
                    aria-label="Abrir menu"
                    aria-expanded={props.drawerOpen}
                    className="flex justify-center items-center size-11 shrink-0 rounded-full text-neutral-700 hover:bg-neutral-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                    onClick={props.onMenuClick}
                >
                    <Menu size={20} />
                </button>

                <div className="flex-1 min-w-0 max-w-72">
                    <MonthSelector />
                </div>

                <AccountMenu placement="topbar" />
            </div>

            {/* Viewing another month: one tap back to this month. Hidden when already there. */}
            {isCurrentMonth(currentDate) ? null :
                <div className="flex justify-center border-t-1 border-slate-200">
                    <BackToCurrentMonth />
                </div>}
        </header>
    );
}

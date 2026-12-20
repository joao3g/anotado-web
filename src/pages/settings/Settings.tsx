import { NavLink, Outlet } from 'react-router';
import { Shield, User, Users } from 'lucide-react';

const TABS = [
    { path: "/settings/profile", label: "Perfil", icon: User },
    { path: "/settings/family", label: "Família", icon: Users },
    { path: "/settings/security", label: "Segurança", icon: Shield },
];

// Settings: tab bar (Perfil, Família, Segurança) + the selected tab (nested route).
// The tabs are links (each tab is a route: back button and shared links work); NavLink sets aria-current="page".
// Same segmented look as SegmentedControl. 3 equal columns on phones, so nothing scrolls sideways (icons from sm up: "Segurança" fits at 360px).
export default function SettingsPage() {
    return (
        <div className="flex flex-col w-full max-w-3xl">
            <div className="flex flex-col mb-4">
                <h1 className="text-2xl md:text-3xl font-[600]">Configurações</h1>
                <p className="text-sm/6 text-neutral-600">Gerencie seu perfil, sua família, seu plano e sua segurança.</p>
            </div>

            <nav aria-label="Configurações" className="grid grid-cols-3 sm:w-max gap-1 p-1 mb-6 rounded-full bg-neutral-100">
                {TABS.map(tab => (
                    <NavLink
                        key={tab.path}
                        to={tab.path}
                        className={({ isActive }) =>
                            `flex justify-center items-center gap-1.5 min-w-0 h-10 md:h-9 px-3 sm:px-4 rounded-full text-sm font-[500] focus-visible:outline-2 focus-visible:outline-brand transition-colors ${isActive ? "bg-white text-ink shadow-sm" : "text-neutral-600 hover:text-ink"}`
                        }
                    >
                        <tab.icon size={16} aria-hidden="true" className="hidden sm:block shrink-0" />
                        <span className="truncate">{tab.label}</span>
                    </NavLink>
                ))}
            </nav>

            <Outlet />
        </div>
    );
}

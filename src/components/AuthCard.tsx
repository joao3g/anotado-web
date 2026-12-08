import { Icon } from "./Icon";

type AuthCardProps = {
    title: string
    description?: React.ReactNode
    icon?: React.ReactNode // Result screens: a round icon above the title ("E-mail confirmado!")
    children: React.ReactNode
    footer?: React.ReactNode // Under the box, e.g. "Já tem conta? Fazer login"
    aside?: React.ReactNode // Login: the example panel on the right, from lg up
}

// One box per auth screen (login, sign-up, password, email). Phones: no border, full width (the page is white).
// From sm: a bordered card on the gray page. The title is a real <h1>, so screen readers can jump to it.
export function AuthCard(props: AuthCardProps) {
    return (
        <div className="flex min-h-screen bg-white sm:bg-slate-50">
            <div className="flex flex-1 justify-center items-start sm:items-center px-4 py-8">
                <div className="flex flex-col gap-6 w-full max-w-md">
                    <div className="flex items-center gap-3">
                        <Icon />
                        <span className="font-[600] text-md">Anotado</span>
                    </div>

                    <main className="flex flex-col gap-5 sm:p-8 sm:bg-white sm:border-1 sm:border-slate-200 sm:rounded-2xl sm:shadow-sm">
                        {props.icon ?
                            <div className="flex items-center justify-center size-12 rounded-full bg-brand/10 text-brand" aria-hidden="true">
                                {props.icon}
                            </div>
                            : null}
                        <div className="flex flex-col gap-1">
                            <h1 className="font-[600] text-xl">{props.title}</h1>
                            {props.description ? <p className="text-sm text-neutral-600 [overflow-wrap:anywhere]">{props.description}</p> : null}
                        </div>
                        {props.children}
                    </main>

                    {props.footer ? <div className="flex justify-center text-sm text-neutral-600">{props.footer}</div> : null}
                </div>
            </div>
            {props.aside}
        </div>
    );
}

// A real link styled as text: opens in a new tab, works with the keyboard. 44px tall on phones (touch target).
export const AUTH_LINK = "inline-flex items-center min-h-11 md:min-h-0 font-[600] text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand rounded-sm";

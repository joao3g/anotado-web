import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

type FormAlertProps = {
    variant: "error" | "warning" | "info" | "success"
    title?: string
    children: React.ReactNode
}

const STYLES = {
    error: { colors: "bg-red-50 border-red-200 text-red-700", icon: CircleAlert },
    warning: { colors: "bg-orange-50 border-orange-200 text-orange-700", icon: TriangleAlert },
    info: { colors: "bg-brand/5 border-brand/20 text-brand", icon: Info },
    success: { colors: "bg-green-50 border-green-200 text-green-700", icon: CircleCheck },
};

// A form's own message (wrong password, no connection, "já está em uso"), at the top of the form.
// Stays until the next try, unlike a toast. Errors and warnings are role="alert" (read when they appear);
// info and success are role="status" (read politely). Icon + text, so the meaning never depends on the color.
export function FormAlert(props: FormAlertProps) {
    const { colors, icon: AlertIcon } = STYLES[props.variant];
    const urgent = props.variant === "error" || props.variant === "warning";

    return (
        <div role={urgent ? "alert" : "status"} className={`flex gap-2 items-start p-4 border-1 rounded-2xl ${colors}`}>
            <AlertIcon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-0.5 min-w-0 text-sm [overflow-wrap:anywhere]">
                {props.title ? <span className="font-[600]">{props.title}</span> : null}
                {props.children}
            </div>
        </div>
    );
}

import { CircleAlert, TriangleAlert } from "lucide-react";

type FormAlertProps = {
    variant: "error" | "warning"
    title?: string
    children: React.ReactNode
}

// A form's own message (wrong password, no connection, "já está em uso"), at the top of the form.
// Stays until the next try, unlike a toast. role="alert": screen readers read it when it appears.
// Icon + text, so the meaning never depends on the color.
export function FormAlert(props: FormAlertProps) {
    const colors = props.variant === "error"
        ? "bg-red-50 border-red-200 text-red-700"
        : "bg-orange-50 border-orange-200 text-orange-700";
    const AlertIcon = props.variant === "error" ? CircleAlert : TriangleAlert;

    return (
        <div role="alert" className={`flex gap-2 items-start p-4 border-1 rounded-2xl ${colors}`}>
            <AlertIcon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-0.5 min-w-0 text-sm [overflow-wrap:anywhere]">
                {props.title ? <span className="font-[600]">{props.title}</span> : null}
                {props.children}
            </div>
        </div>
    );
}

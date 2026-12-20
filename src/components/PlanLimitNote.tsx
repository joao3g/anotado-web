import { Link } from "react-router";

// "Ver plano": goes to the Plano card in Settings > Família. onClick: e.g. close the modal it sits in.
export function PlanLink(props: { onClick?: () => void }) {
    return (
        <Link to="/settings/family#plano" onClick={props.onClick} className="font-[600] text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand rounded-sm">Ver plano</Link>
    );
}

// Short line under a disabled "add" button: why it is disabled, and a link to the plan.
// id: pass it to the button's describedBy, so screen readers read the reason.
export function PlanLimitNote(props: { id: string, children: React.ReactNode }) {
    return (
        <span id={props.id} className="text-xs text-neutral-600">
            {props.children}{" "}
            <PlanLink />
        </span>
    );
}

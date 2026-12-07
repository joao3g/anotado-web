import { CardSkeleton } from "./CardSkeleton";

type EmptyStateProps = {
    icon: React.ReactNode // A lucide icon, size 24
    title: string // Names what is empty, e.g. "Nenhuma despesa em dezembro de 2026"
    description: string // One line: what to do next
    actions?: React.ReactNode // Usually one primary Button (one main action per screen)
    framed?: boolean // Default true: in its own card. false when it sits inside a card that is already there (e.g. under tabs).
}

// Shared empty state: icon bubble, title, one line, then the action(s).
// Only for "nothing here yet"; a failed load uses LoadError, so missing data never looks like an empty month.
export function EmptyState(props: EmptyStateProps) {
    const content = (
        <div className="flex flex-col gap-4 justify-center items-center py-12">
            <div className="flex items-center justify-center size-16 bg-neutral-100 rounded-full text-neutral-500" aria-hidden="true">
                {props.icon}
            </div>
            <span className="text-lg font-[600] text-center">{props.title}</span>
            <span className="text-sm text-center text-neutral-600 max-w-md">{props.description}</span>
            {props.actions}
        </div>
    );

    return props.framed === false ? content : <CardSkeleton>{content}</CardSkeleton>;
}

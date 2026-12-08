import { useId } from 'react';
import { Button } from '../../components/Button';

type SettingsCardProps = {
    title: string
    description?: React.ReactNode
    children?: React.ReactNode
    // Save button (and "Alterações não salvas"): always at the bottom right of the card; full width on phones.
    footer?: React.ReactNode
    tone?: "danger" // Red border and title: "Sair da família"
    flush?: boolean // Content touches the card's sides (member rows draw their own padding)
}

// One settings box: title (h2), short description, content, footer.
export function SettingsCard(props: SettingsCardProps) {
    const titleId = useId();
    const danger = props.tone === "danger";

    return (
        <section
            aria-labelledby={titleId}
            className={`flex flex-col bg-white border-1 rounded-2xl ${danger ? "border-red-200" : "border-slate-200"}`}
        >
            <div className="flex flex-col gap-1 px-4 sm:px-6 pt-5">
                <h2 id={titleId} className={`text-lg font-[600] ${danger ? "text-red-600" : "text-ink"}`}>{props.title}</h2>
                {props.description ? <p className="text-sm text-neutral-600">{props.description}</p> : null}
            </div>

            {props.children ?
                <div className={`flex flex-col gap-4 pt-4 ${props.flush ? "" : "px-4 sm:px-6"} ${props.footer ? "" : "pb-5"}`}>
                    {props.children}
                </div>
                : <div className="pb-5" />}

            {props.footer ?
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end sm:items-center gap-3 mt-5 px-4 sm:px-6 py-4 border-t-1 border-slate-200">
                    {props.footer}
                </div>
                : null}
        </section>
    );
}

// Footer helper: "Alterações não salvas" (only while something changed) + the save button.
// Put the whole SettingsCard inside the <form>, so this submit button belongs to it.
export function SaveFooter(props: { changed: boolean, saving: boolean, label?: string, savingLabel?: string, hideUnsavedNote?: boolean }) {
    return (
        <>
            {props.changed && !props.saving && !props.hideUnsavedNote ? <span className="text-xs text-neutral-600 text-center sm:text-right">Alterações não salvas</span> : null}
            <div className="w-full sm:w-max">
                <Button variant="primary" type="submit" disabled={props.saving || !props.changed}>
                    {props.saving ? props.savingLabel ?? "Salvando..." : props.label ?? "Salvar alterações"}
                </Button>
            </div>
        </>
    );
}

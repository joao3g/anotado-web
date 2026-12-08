import { useState } from "react";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { Button } from "../Button";
import { Modal } from "./Modal";

type ConfirmActionProps = {
    title: string
    description: string
    // Awaited: while it runs both buttons are disabled, so a double tap can't delete twice.
    onDelete: () => Promise<void> | void
    onClose: () => void
    confirmLabel?: string // Red button text. Default "Excluir".
    pendingLabel?: string // Red button text while it runs. Default "Excluindo...".
    cancelLabel?: string // Default "Cancelar". Change it when the action itself is a "cancel" (e.g. a recurrence).
    // Set when the action cannot be done (e.g. 409, card in use): shown in the dialog, the red button is
    // disabled and "Cancelar" becomes "Fechar". Stays until the dialog closes, unlike a toast.
    error?: { title: string, description: string }
}

// Nothing typed here, so a tap outside may close it (same as "Cancelar").
// Focus starts on the safe button ("Cancelar"), never on the red one: Enter by mistake does not delete.
export default function Main(props: ConfirmActionProps) {
    const [deleting, setDeleting] = useState(false);

    async function handleDelete() {
        if (deleting) return;
        setDeleting(true);
        try {
            await props.onDelete();
        } finally {
            setDeleting(false); // The page closes the dialog on success; on failure it can be tried again.
        }
    }

    return (
        <Modal
            size="md"
            closeOnBackdrop
            icon={
                <div className="flex justify-center items-center size-12 rounded-full bg-red-100/50 text-red-600">
                    <TriangleAlert size={20} />
                </div>
            }
            title={props.title}
            description={props.description}
            onClose={() => { if (!deleting) props.onClose(); }}
        >
            {props.error ?
                <div role="alert" className="flex gap-2 items-start p-4 bg-red-50 border-1 border-red-200 rounded-3xl text-red-700">
                    <CircleAlert size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-[600]">{props.error.title}</span>
                        <span className="text-xs">{props.error.description}</span>
                    </div>
                </div>
                : null}

            <div className="flex flex-row justify-end gap-x-3">
                <div>
                    <Button variant="secondary" type="button" onClick={props.onClose} disabled={deleting} autoFocusInModal>{props.error ? "Fechar" : props.cancelLabel ?? "Cancelar"}</Button>
                </div>

                <div>
                    <Button variant="danger" type="button" onClick={handleDelete} disabled={deleting || !!props.error}>{deleting ? props.pendingLabel ?? "Excluindo..." : props.confirmLabel ?? "Excluir"}</Button>
                </div>
            </div>
        </Modal>
    );
}

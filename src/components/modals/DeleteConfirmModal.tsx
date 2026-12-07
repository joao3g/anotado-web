import { useState } from "react";
import { TriangleAlert } from "lucide-react";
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
            <div className="flex flex-row justify-end gap-x-3">
                <div>
                    <Button variant="secondary" type="button" onClick={props.onClose} disabled={deleting} autoFocusInModal>{props.cancelLabel ?? "Cancelar"}</Button>
                </div>

                <div>
                    <Button variant="danger" type="button" onClick={handleDelete} disabled={deleting}>{deleting ? props.pendingLabel ?? "Excluindo..." : props.confirmLabel ?? "Excluir"}</Button>
                </div>
            </div>
        </Modal>
    );
}

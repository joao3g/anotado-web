import { useEffect, useState } from "react";
import { Button } from "./Button";
import * as authService from "../api/services/auth.service";

// The API sends at most one email every 2 minutes (a new request sooner sends nothing, with the same answer).
// The countdown only shows that rule; the server keeps it.
const WAIT_SECONDS = 120;

type ResendVerificationButtonProps = {
    email: string
    // Runs first; false = don't send (e.g. the page shows "Informe um e-mail válido." under its field).
    beforeSend?: () => boolean
}

// "Reenviar e-mail" for the sign-up confirmation. After sending: "Reenviar em 1:59", then it turns on again.
export function ResendVerificationButton(props: ResendVerificationButtonProps) {
    const [sending, setSending] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [sent, setSent] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (secondsLeft <= 0) return;
        const timer = setTimeout(() => setSecondsLeft(current => current - 1), 1000);
        return () => clearTimeout(timer);
    }, [secondsLeft]);

    async function handleClick() {
        if (props.beforeSend && !props.beforeSend()) return;
        setSending(true);
        setFailed(false);
        try {
            await authService.resendVerification(props.email);
            setSent(true);
            setSecondsLeft(WAIT_SECONDS);
        } catch {
            setFailed(true);
        } finally {
            setSending(false);
        }
    }

    const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

    return (
        <div className="flex flex-col w-full gap-1">
            <Button variant="secondary" type="button" onClick={handleClick} disabled={sending || secondsLeft > 0}>
                {sending ? "Reenviando..." : secondsLeft > 0 ? `Reenviar em ${countdown}` : "Reenviar e-mail"}
            </Button>
            {/* aria-live: read when it changes; not on every countdown second (the button text is not live). */}
            <span aria-live="polite" className="text-xs text-center empty:hidden">
                {failed ?
                    <span className="text-red-600">Não foi possível reenviar. Verifique sua conexão e tente de novo.</span>
                    : sent ? <span className="text-neutral-600">E-mail reenviado. Veja a caixa de entrada e o spam; pode levar alguns minutos.</span>
                        : null}
            </span>
        </div>
    );
}

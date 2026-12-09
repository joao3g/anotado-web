import { isAxiosError } from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CircleCheck, LoaderCircle } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { AuthCard, AUTH_LINK } from '../components/AuthCard';
import { FormAlert } from '../components/FormAlert';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import * as authService from '../api/services/auth.service';
import { getApiErrorMessage } from '../api/services/client';
import { useAuth } from '../hooks/useAuth';

// The token comes in the URL hash (#token=...): browsers never send the hash to a server.
// No side effect here: React may call a state initializer twice.
function readTokenFromHash() {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

    return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : "";
}

// Opened from the sign-up email. Confirms the email, then the user logs in.
export default function VerifyEmailPage() {
    const navigate = useNavigate();

    const [token] = useState(readTokenFromHash);
    const authContext = useAuth();
    // "changed": a new email from Settings > Perfil. "taken": another account got that email first.
    const [status, setStatus] = useState<"checking" | "ok" | "changed" | "taken" | "invalid">(token ? "checking" : "invalid");
    const [takenMessage, setTakenMessage] = useState("");
    const [email, setEmail] = useState("");
    const [emailError, setEmailError] = useState("");
    // The link works once. React StrictMode runs effects twice in development: without this guard
    // the second call would find the token already used and show "invalid".
    const called = useRef(false);

    useEffect(() => {
        // Remove the token from the address bar, so it does not stay in the history.
        if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);

        if (!token || called.current) return;
        called.current = true;

        authService.verifyEmail(token)
            .then(async ({ emailChanged }) => {
                setStatus(emailChanged ? "changed" : "ok");
                // Logged in on this device: show the new email at once.
                if (emailChanged && localStorage.getItem("token")) await authContext.refreshUser().catch(() => { });
            })
            .catch((error) => {
                if (isAxiosError(error) && error.response?.status === 409) {
                    setTakenMessage(getApiErrorMessage(error, "Este e-mail já está em uso em outra conta."));
                    setStatus("taken");
                }
                else setStatus("invalid");
            });
    }, [token, authContext]);

    const loggedIn = Boolean(authContext.user);
    const next = loggedIn
        ? { to: "/settings/profile", label: "Ir para o Perfil" }
        : { to: "/login", label: "Fazer login" };

    if (status === "checking") return (
        <AuthCard title="Confirmando seu e-mail">
            <div role="status" aria-busy="true" className="flex items-center gap-3 text-sm text-neutral-600">
                <LoaderCircle size={20} className="animate-spin motion-reduce:animate-none text-brand shrink-0" aria-hidden="true" />
                Só um instante...
            </div>
        </AuthCard>
    );

    if (status === "changed") return (
        <AuthCard icon={<CircleCheck size={22} />} title="E-mail alterado!" description="Sua conta agora usa este e-mail para login, recuperação de senha e avisos.">
            <Button variant="primary" type="button" onClick={() => navigate(next.to)}>{next.label}</Button>
        </AuthCard>
    );

    if (status === "taken") return (
        <AuthCard title="E-mail não alterado">
            <FormAlert variant="warning">{takenMessage}</FormAlert>
            <Button variant="primary" type="button" onClick={() => navigate(next.to)}>{next.label}</Button>
        </AuthCard>
    );

    if (status === "ok") return (
        <AuthCard icon={<CircleCheck size={22} />} title="E-mail confirmado!" description="Agora é só fazer login.">
            <Button variant="primary" type="button" onClick={() => navigate("/login")}>Fazer login</Button>
        </AuthCard>
    );

    // Invalid, used or expired link: a small form to get a new one. Same answer whether or not the email has an account.
    return (
        <AuthCard title="Link inválido" footer={<Link to="/login" className={AUTH_LINK}>Ir para o login</Link>}>
            <FormAlert variant="warning">Este link é inválido, já foi usado ou expirou. Se o seu e-mail ainda não foi confirmado, peça um novo link.</FormAlert>
            <Input
                type="email"
                label="E-mail da conta"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                error={emailError}
            />
            <ResendVerificationButton
                email={email.trim()}
                beforeSend={() => {
                    if (/^\S+@\S+\.\S+$/.test(email.trim())) return true;
                    setEmailError("Informe um e-mail válido.");
                    requestAnimationFrame(() => document.querySelector<HTMLElement>("main [aria-invalid=true]")?.focus());
                    return false;
                }}
            />
        </AuthCard>
    );
}

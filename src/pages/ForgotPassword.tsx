import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { isAxiosError } from 'axios';
import { MailCheck } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { AuthCard, AUTH_LINK } from '../components/AuthCard';
import { FormAlert } from '../components/FormAlert';
import * as authService from '../api/services/auth.service';

export default function ForgotPasswordPage() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [emailError, setEmailError] = useState("");
    const [formError, setFormError] = useState("");
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (sending) return;

        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            setEmailError("Informe um e-mail válido.");
            requestAnimationFrame(() => document.querySelector<HTMLElement>("form [aria-invalid=true]")?.focus());
            return;
        }

        setFormError("");
        setSending(true);
        try {
            await authService.forgotPassword(email.trim());
            // Same message whether or not an account has this email (the API does not tell either).
            setSent(true);
        } catch (error) {
            setFormError(isAxiosError(error) && !error.response
                ? "Sem conexão. Verifique sua internet e tente de novo."
                : "Não foi possível enviar o link. Tente de novo em alguns minutos.");
        } finally {
            setSending(false);
        }
    }

    const footer = <Link to="/login" className={AUTH_LINK}>Voltar para o login</Link>;

    if (sent) return (
        <AuthCard
            icon={<MailCheck size={22} />}
            title="Confira seu e-mail"
            description={<>Se existir uma conta com <strong>{email.trim()}</strong>, enviamos um link para criar uma nova senha. Ele vale por 30 minutos.</>}
        >
            <p className="text-xs text-neutral-600">Não chegou? Veja a caixa de spam ou peça de novo em alguns minutos.</p>
            <Button variant="primary" type="button" onClick={() => navigate("/login")}>Voltar para o login</Button>
        </AuthCard>
    );

    return (
        <AuthCard
            title="Esqueceu a senha?"
            description="Informe o e-mail da sua conta. Vamos enviar um link para criar uma nova senha."
            footer={<span>Lembrou a senha? {footer}</span>}
        >
            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                {formError ? <FormAlert variant="error">{formError}</FormAlert> : null}

                <Input
                    type="email"
                    label="E-mail"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    disabled={sending}
                    onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                    error={emailError}
                />

                <Button variant="primary" type="submit" disabled={sending}>
                    {sending ? "Enviando..." : "Enviar link"}
                </Button>
            </form>
        </AuthCard>
    );
}

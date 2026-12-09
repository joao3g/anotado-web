import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { PasswordInput } from '../components/Input';
import { AuthCard, AUTH_LINK } from '../components/AuthCard';
import { FormAlert } from '../components/FormAlert';
import * as authService from '../api/services/auth.service';
import { getApiErrorMessage } from '../api/services/client';
import { useToast } from '../hooks/useToast';

// The token comes in the URL hash (#token=...): browsers never send the hash to a server.
// No side effect here: React may call a state initializer twice.
function readTokenFromHash() {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

    return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : "";
}

export default function ResetPasswordPage() {
    const navigate = useNavigate();
    const { addToast } = useToast();

    const [token] = useState(readTokenFromHash);
    const [newPassword, setNewPassword] = useState("");
    const [newPasswordRepeat, setNewPasswordRepeat] = useState("");
    const [errors, setErrors] = useState<{ newPassword?: string, newPasswordRepeat?: string }>({});
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);
    const [linkInvalid, setLinkInvalid] = useState(!token);

    // Remove the token from the address bar once it is in state, so it does not stay in the history.
    useEffect(() => {
        if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
    }, []);

    function validate() {
        if (newPassword.length < 8) return { newPassword: "Use pelo menos 8 caracteres." };
        if (newPassword.length > 72) return { newPassword: "Use no máximo 72 caracteres." };
        if (newPassword !== newPasswordRepeat) return { newPasswordRepeat: "As senhas não conferem." };

        return {};
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (saving) return;

        const found = validate();
        setErrors(found);
        if (found.newPassword || found.newPasswordRepeat) {
            requestAnimationFrame(() => document.querySelector<HTMLElement>("form [aria-invalid=true]")?.focus());
            return;
        }

        setFormError("");
        setSaving(true);
        try {
            await authService.resetPassword(token, newPassword);
            addToast("Senha alterada! Faça login com a nova senha.", "success");
            navigate("/login");
        } catch (error) {
            const message = getApiErrorMessage(error, "Não foi possível alterar a senha. Verifique sua conexão e tente de novo.");
            if (message.startsWith("Link inválido")) setLinkInvalid(true);
            else setFormError(message);
        } finally {
            setSaving(false);
        }
    }

    const footer = <Link to="/login" className={AUTH_LINK}>Voltar para o login</Link>;

    if (linkInvalid) return (
        <AuthCard title="Link inválido" footer={footer}>
            <FormAlert variant="warning">Este link é inválido, já foi usado ou expirou. Peça um novo link.</FormAlert>
            <Button variant="primary" type="button" onClick={() => navigate("/forgot-password")}>Pedir novo link</Button>
        </AuthCard>
    );

    return (
        <AuthCard title="Criar nova senha" description="Escolha uma senha que você não usa em outros sites." footer={footer}>
            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                {formError ? <FormAlert variant="error">{formError}</FormAlert> : null}

                <PasswordInput label="Nova senha" autoComplete="new-password" hint="Mínimo de 8 caracteres." value={newPassword} disabled={saving}
                    onChange={(e) => { setNewPassword(e.target.value); setErrors(current => ({ ...current, newPassword: undefined })); }}
                    error={errors.newPassword} />
                <PasswordInput label="Repetir nova senha" autoComplete="new-password" value={newPasswordRepeat} disabled={saving}
                    onChange={(e) => { setNewPasswordRepeat(e.target.value); setErrors(current => ({ ...current, newPasswordRepeat: undefined })); }}
                    error={errors.newPasswordRepeat} />

                <Button variant="primary" type="submit" disabled={saving}>
                    {saving ? "Salvando..." : "Salvar nova senha"}
                </Button>
            </form>
        </AuthCard>
    );
}

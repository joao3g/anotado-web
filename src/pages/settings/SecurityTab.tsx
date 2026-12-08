import { useState } from 'react';
import { PasswordInput } from '../../components/Input';
import { FormAlert } from '../../components/FormAlert';
import * as authService from '../../api/services/auth.service';
import { getApiErrorMessage } from '../../api/services/client';
import { useToast } from '../../hooks/useToast';
import { SaveFooter, SettingsCard } from './SettingsCard';

type Field = "currentPassword" | "newPassword" | "newPasswordRepeat";

export default function SecurityTab() {
    const { addToast } = useToast();

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newPasswordRepeat, setNewPasswordRepeat] = useState("");
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    function validate() {
        const found: Partial<Record<Field, string>> = {};
        if (!currentPassword) found.currentPassword = "Digite sua senha atual.";
        if (newPassword.length < 8) found.newPassword = "Use pelo menos 8 caracteres.";
        else if (newPassword.length > 72) found.newPassword = "Use no máximo 72 caracteres.";
        else if (currentPassword && newPassword === currentPassword) found.newPassword = "A nova senha deve ser diferente da atual.";
        if (!found.newPassword && newPassword !== newPasswordRepeat) found.newPasswordRepeat = "As novas senhas não conferem.";

        return found;
    }

    function focusFirstInvalid() {
        requestAnimationFrame(() => document.querySelector<HTMLElement>("main form [aria-invalid=true]")?.focus());
    }

    function change(field: Field, setter: (value: string) => void) {
        return (event: React.ChangeEvent<HTMLInputElement>) => {
            setter(event.target.value);
            setErrors(current => ({ ...current, [field]: undefined }));
        };
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (saving) return;

        const found = validate();
        setErrors(found);
        if (Object.keys(found).length) return focusFirstInvalid();

        setFormError("");
        setSaving(true);
        try {
            await authService.changePassword(currentPassword, newPassword);
            setCurrentPassword("");
            setNewPassword("");
            setNewPasswordRepeat("");
            addToast("Senha alterada!", "success");
        } catch (error) {
            const message = getApiErrorMessage(error, "Não foi possível alterar a senha. Verifique sua conexão e tente de novo.");
            // The two answers about a field go under it; anything else in the box at the top.
            if (message === "Senha atual incorreta.") { setErrors({ currentPassword: message }); focusFirstInvalid(); }
            else if (message === "A nova senha deve ser diferente da atual.") { setErrors({ newPassword: message }); focusFirstInvalid(); }
            else setFormError(message);
        } finally {
            setSaving(false);
        }
    }

    const changed = Boolean(currentPassword || newPassword || newPasswordRepeat);

    return (
        <form onSubmit={handleSubmit} noValidate>
            <SettingsCard
                title="Alterar senha"
                description="Outros aparelhos já conectados continuam conectados."
                footer={<SaveFooter changed={changed} saving={saving} label="Alterar senha" savingLabel="Alterando..." hideUnsavedNote />}
            >
                {formError ? <FormAlert variant="error">{formError}</FormAlert> : null}
                <PasswordInput label="Senha atual" autoComplete="current-password" value={currentPassword} disabled={saving}
                    onChange={change("currentPassword", setCurrentPassword)} error={errors.currentPassword} />
                <PasswordInput label="Nova senha" autoComplete="new-password" hint="Mínimo de 8 caracteres." value={newPassword} disabled={saving}
                    onChange={change("newPassword", setNewPassword)} error={errors.newPassword} />
                <PasswordInput label="Repetir nova senha" autoComplete="new-password" value={newPasswordRepeat} disabled={saving}
                    onChange={change("newPasswordRepeat", setNewPasswordRepeat)} error={errors.newPasswordRepeat} />
            </SettingsCard>
        </form>
    );
}

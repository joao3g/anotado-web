import { useRef, useState } from 'react';
import { Camera, Clock, Images, Trash } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { CameraModal } from '../../components/modals/CameraModal';
import { Input } from '../../components/Input';
import { DropdownMenu, type DropdownMenuItem } from '../../components/DropdownMenu';
import { FormAlert } from '../../components/FormAlert';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import * as authService from '../../api/services/auth.service';
import { getApiErrorMessage } from '../../api/services/client';
import type { User } from '../../api/types/auth';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { queryClient } from '../../queryClient';
import { fileToAvatarDataUrl } from '../../image';
import { formatPhone } from '../../utils';
import { BotsCard } from './BotsCard';
import { SaveFooter, SettingsCard } from './SettingsCard';

// Photo + "Alterar foto ▾" menu, at the top of "Informações pessoais". Saved at once (not by the form's button).
function PhotoRow(props: { user: User }) {
    const authContext = useAuth();
    const { addToast } = useToast();
    const fileInput = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [cameraOpen, setCameraOpen] = useState(false);

    // In-app camera only where the browser has one (HTTPS or localhost).
    const canUseCamera = Boolean(navigator.mediaDevices?.getUserMedia);

    async function afterChange(message: string) {
        await authContext.refreshUser();
        queryClient.invalidateQueries({ queryKey: ['family'] }); // The photo also shows in the member list
        addToast(message, "success");
    }

    // Uploads an already resized photo. Returns true when saved.
    async function saveAvatar(avatar: string) {
        try {
            await authService.updateAvatar(avatar);
            await afterChange("Foto atualizada!");
            return true;
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível enviar a foto."), "error");
            return false;
        }
    }

    async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = ""; // Choosing the same file again still triggers onChange
        if (!file) return;

        setBusy(true);
        try {
            let avatar: string;
            try {
                avatar = await fileToAvatarDataUrl(file);
            } catch {
                return addToast("Não foi possível ler essa imagem. Tente uma foto JPG ou PNG.", "error");
            }

            await saveAvatar(avatar);
        } finally {
            setBusy(false);
        }
    }

    async function handleCameraCapture(avatar: string) {
        if (await saveAvatar(avatar)) setCameraOpen(false);
    }

    async function handleRemove() {
        setBusy(true);
        try {
            await authService.removeAvatar();
            await afterChange("Foto removida.");
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível remover a foto."), "error");
        } finally {
            setBusy(false);
        }
    }

    const items: DropdownMenuItem[] = [
        ...(canUseCamera ? [{ label: "Tirar foto", icon: <Camera size={16} aria-hidden="true" />, onSelect: () => setCameraOpen(true) }] : []),
        { label: "Escolher da galeria", icon: <Images size={16} aria-hidden="true" />, onSelect: () => fileInput.current?.click() },
        ...(props.user.avatar ? ["separator" as const, { label: "Remover foto", icon: <Trash size={16} aria-hidden="true" />, onSelect: handleRemove, destructive: true }] : []),
    ];

    return (
        <div className="flex items-center gap-4">
            {cameraOpen ? <CameraModal onClose={() => setCameraOpen(false)} onCapture={handleCameraCapture} /> : null}
            <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={handleFile} />

            <Avatar name={props.user.name} avatar={props.user.avatar} className="size-20 text-2xl" />
            <div className="flex flex-col items-start gap-2 min-w-0">
                <DropdownMenu
                    label="Alterar foto"
                    trigger={{ text: busy ? "Aguarde..." : "Alterar foto", disabled: busy }}
                    items={items}
                />
                <span className="text-xs text-neutral-600">JPG, PNG ou WEBP. Recortada em quadrado.</span>
            </div>
        </div>
    );
}

// A new email waits for the link sent to it. Until then the account keeps the current email.
// Server answers (e.g. "Aguarde 2 minutos para reenviar.") show inside this box.
function PendingEmailNotice(props: { pendingEmail: string }) {
    const authContext = useAuth();
    const { addToast } = useToast();
    const [busy, setBusy] = useState<"resend" | "cancel" | null>(null);
    const [message, setMessage] = useState<{ text: string, error: boolean } | null>(null);

    async function resend() {
        setBusy("resend");
        setMessage(null);
        try {
            await authService.resendEmailChange();
            setMessage({ text: "Link reenviado. Veja a caixa de entrada e o spam.", error: false });
        } catch (error) {
            setMessage({ text: getApiErrorMessage(error, "Não foi possível reenviar o e-mail. Verifique sua conexão."), error: true });
        } finally {
            setBusy(null);
        }
    }

    async function cancel() {
        setBusy("cancel");
        setMessage(null);
        try {
            await authService.cancelEmailChange();
            await authContext.refreshUser();
            addToast("Troca de e-mail cancelada.", "info");
        } catch (error) {
            setMessage({ text: getApiErrorMessage(error, "Não foi possível cancelar a troca. Verifique sua conexão."), error: true });
            setBusy(null);
        }
    }

    const linkClass = "inline-flex items-center min-h-11 md:min-h-0 font-[600] underline underline-offset-2 hover:no-underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-brand rounded-sm";

    return (
        <div className="flex flex-col gap-2 p-4 bg-orange-50 border-1 border-orange-200 rounded-2xl text-sm text-orange-700">
            <span className="inline-flex items-center gap-1.5 w-max rounded-full px-2 py-0.5 text-xs font-[600] bg-yellow-100 text-yellow-700">
                <Clock size={14} aria-hidden="true" />Aguardando confirmação
            </span>
            <p className="[overflow-wrap:anywhere]">
                Abra o link que enviamos para <strong>{props.pendingEmail}</strong>. Até lá, sua conta continua com o e-mail atual.
            </p>
            <div className="flex flex-wrap items-center gap-x-2">
                <button type="button" className={linkClass} onClick={resend} disabled={busy !== null}>
                    {busy === "resend" ? "Reenviando..." : "Reenviar e-mail"}
                </button>
                <span aria-hidden="true">·</span>
                <button type="button" className={linkClass} onClick={cancel} disabled={busy !== null}>
                    {busy === "cancel" ? "Cancelando..." : "Cancelar troca"}
                </button>
            </div>
            <span aria-live="polite" className="empty:hidden">
                {message ? <span className={message.error ? "text-red-700" : ""}>{message.text}</span> : null}
            </span>
        </div>
    );
}

type Field = "name" | "email" | "phone";

// Initial values come from props: this form is only rendered once the user is loaded.
function PersonalInfoCard(props: { user: User }) {
    const authContext = useAuth();
    const { addToast } = useToast();

    const [name, setName] = useState(props.user.name ?? "");
    const [email, setEmail] = useState(props.user.email ?? "");
    const [phone, setPhone] = useState(props.user.phone ?? ""); // Digits only
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const changed = name !== (props.user.name ?? "") || email !== (props.user.email ?? "") || phone !== (props.user.phone ?? "");

    function focusFirstInvalid() {
        requestAnimationFrame(() => document.querySelector<HTMLElement>("main form [aria-invalid=true]")?.focus());
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (saving) return;

        const found: Partial<Record<Field, string>> = {};
        if (!name.trim()) found.name = "Digite seu nome completo.";
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Digite um e-mail válido.";
        if (phone && phone.length < 10) found.phone = "Telefone incompleto. Use DDD + número.";
        setErrors(found);
        if (Object.keys(found).length) return focusFirstInvalid();

        setFormError("");
        setSaving(true);
        try {
            const { emailChangePending } = await authService.updateProfile({ name: name.trim(), email: email.trim(), phone });
            await authContext.refreshUser();
            queryClient.invalidateQueries({ queryKey: ['family'] });
            addToast(
                emailChangePending
                    ? `Enviamos um link para ${email.trim()}. Seu e-mail muda quando você confirmar.`
                    : "Perfil atualizado!",
                "success"
            );
        } catch (error) {
            const message = getApiErrorMessage(error, "Não foi possível salvar o perfil. Verifique sua conexão e tente de novo.");
            if (message === "E-mail já está em uso.") { setErrors({ email: message }); focusFirstInvalid(); }
            else setFormError(message);
        } finally {
            setSaving(false);
        }
    }

    function change(field: Field, value: string, setter: (value: string) => void) {
        setter(value);
        setErrors(current => ({ ...current, [field]: undefined }));
    }

    return (
        <form onSubmit={handleSubmit} noValidate>
            <SettingsCard title="Informações pessoais" footer={<SaveFooter changed={changed} saving={saving} />}>
                <PhotoRow user={props.user} />
                {formError ? <FormAlert variant="error">{formError}</FormAlert> : null}

                <Input type="text" label="Nome completo" autoComplete="name" maxLength={100} value={name} disabled={saving}
                    onChange={(e) => change("name", e.target.value, setName)} error={errors.name} />
                <Input type="email" label="E-mail" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} disabled={saving}
                    onChange={(e) => change("email", e.target.value, setEmail)} error={errors.email} />
                {props.user.pendingEmail ? <PendingEmailNotice pendingEmail={props.user.pendingEmail} /> : null}
                <Input
                    type="tel"
                    label="Telefone"
                    autoComplete="tel-national"
                    inputMode="numeric"
                    placeholder="(11) 91234-5678"
                    hint="Opcional. DDD + número."
                    value={formatPhone(phone)}
                    disabled={saving}
                    onChange={(e) => change("phone", e.target.value.replace(/\D/g, "").slice(0, 11), setPhone)}
                    error={errors.phone}
                />
            </SettingsCard>
        </form>
    );
}

export default function ProfileTab() {
    const { user } = useAuth();

    if (!user) {
        return (
            <div className="flex flex-col gap-4">
                <LoadingSkeleton className="h-[34rem] w-full rounded-2xl" />
                <LoadingSkeleton className="h-48 w-full rounded-2xl" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            {/* key: reset the form when the saved profile changes */}
            {/* pendingEmail too: after asking for a new email, the field shows the current email again */}
            <PersonalInfoCard key={`${user.name}|${user.email}|${user.phone}|${user.pendingEmail}`} user={user} />
            <BotsCard />
        </div>
    );
}

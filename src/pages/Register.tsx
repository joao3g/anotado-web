import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { Input, PasswordInput } from '../components/Input';
import { AuthCard, AUTH_LINK } from '../components/AuthCard';
import { FormAlert } from '../components/FormAlert';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import { MailCheck } from 'lucide-react';
import * as authService from '../api/services/auth.service';
import { getApiErrorMessage } from '../api/services/client';
import { useAuth } from '../hooks/useAuth';
import { clearUtm, getUtm } from '../utm';

type Field = "name" | "email" | "login" | "password" | "passwordRepeat";

// Sign-up. The new account has no family yet: after it, the app shows /onboarding.
export default function RegisterPage() {
    const navigate = useNavigate();
    const authContext = useAuth();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [passwordRepeat, setPasswordRepeat] = useState("");
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const [formError, setFormError] = useState(""); // Server answer, e.g. "Login ou e-mail já está em uso."
    const [submitting, setSubmitting] = useState(false);
    const [sentTo, setSentTo] = useState(""); // Email the confirmation link was sent to

    function validate() {
        const found: Partial<Record<Field, string>> = {};
        if (!name.trim()) found.name = "Informe seu nome.";
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Informe um e-mail válido.";
        if (login.trim().length < 3) found.login = "Use pelo menos 3 caracteres.";
        if (password.length < 8) found.password = "Use pelo menos 8 caracteres.";
        else if (password.length > 72) found.password = "Use no máximo 72 caracteres.";
        if (!found.password && password !== passwordRepeat) found.passwordRepeat = "As senhas não conferem.";

        return found;
    }

    // Clears a field's error while the user fixes it.
    function change(field: Field, setter: (value: string) => void) {
        return (event: React.ChangeEvent<HTMLInputElement>) => {
            setter(event.target.value);
            setErrors(current => ({ ...current, [field]: undefined }));
        };
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (submitting) return;

        const found = validate();
        setErrors(found);
        if (Object.keys(found).length) {
            requestAnimationFrame(() => document.querySelector<HTMLElement>("form [aria-invalid=true]")?.focus());
            return;
        }

        setFormError("");
        setSubmitting(true);
        try {
            const { emailVerificationRequired } = await authService.register({ name: name.trim(), email: email.trim(), login: login.trim(), password, utm: getUtm() });
            clearUtm();

            // Login is refused until the emailed link is opened: show "Confira seu e-mail" instead.
            if (emailVerificationRequired) return setSentTo(email.trim());

            const result = await authService.login(login.trim(), password);
            authContext.login(result.token, result.user);

            navigate("/onboarding");
        } catch (error) {
            setFormError(getApiErrorMessage(error, "Não foi possível criar a conta. Verifique sua conexão e tente de novo."));
        } finally {
            setSubmitting(false);
        }
    }

    if (sentTo) return (
        <AuthCard
            icon={<MailCheck size={22} />}
            title="Confira seu e-mail"
            description={<>Enviamos um link para <strong>{sentTo}</strong>. Abra o link para confirmar seu e-mail e depois faça login. Ele vale por 24 horas.</>}
        >
            <p className="text-xs text-neutral-600">Não chegou? Veja a caixa de spam ou reenvie.</p>
            <div className="flex flex-col gap-3">
                <Button variant="primary" type="button" onClick={() => navigate("/login")}>Ir para o login</Button>
                <ResendVerificationButton email={sentTo} />
            </div>
        </AuthCard>
    );

    return (
        <AuthCard
            title="Criar conta"
            description="Depois você entra na sua família ou cria uma nova."
            footer={<span>Já tem conta? <Link to="/login" className={AUTH_LINK}>Fazer login</Link></span>}
        >
            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                {formError ? <FormAlert variant="error">{formError}</FormAlert> : null}

                <Input type="text" label="Nome completo" autoComplete="name" value={name} disabled={submitting}
                    onChange={change("name", setName)} error={errors.name} />
                <Input type="email" label="E-mail" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} disabled={submitting}
                    hint="Enviaremos um link de confirmação." onChange={change("email", setEmail)} error={errors.email} />
                <Input type="text" label="Usuário" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={login} disabled={submitting}
                    hint="Você vai usar para entrar. Mínimo de 3 caracteres." onChange={change("login", setLogin)} error={errors.login} />
                <PasswordInput label="Senha" autoComplete="new-password" value={password} disabled={submitting}
                    hint="Mínimo de 8 caracteres." onChange={change("password", setPassword)} error={errors.password} />
                <PasswordInput label="Confirmar senha" autoComplete="new-password" value={passwordRepeat} disabled={submitting}
                    onChange={change("passwordRepeat", setPasswordRepeat)} error={errors.passwordRepeat} />

                <Button variant="primary" type="submit" disabled={submitting}>
                    {submitting ? "Criando conta..." : "Criar conta"}
                </Button>
            </form>
        </AuthCard>
    );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { isAxiosError } from 'axios';
import { Button } from '../components/Button';
import { Input, PasswordInput } from '../components/Input';
import * as authService from '../api/services/auth.service';
import { useAuth } from '../hooks/useAuth';
import { Sparkles, TrendingUp } from 'lucide-react';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import { formatMoney } from '../utils';
import { AuthCard, AUTH_LINK } from '../components/AuthCard';
import { FormAlert } from '../components/FormAlert';

// "Balanço" example card: made-up bar heights (%), one bar per month.
const EXAMPLE_HEIGHTS = [45, 62, 38, 70, 55, 88];

function Main() {
    const navigate = useNavigate();

    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [errors, setErrors] = useState<{ login?: string, password?: string }>({});
    // The answer of the last try. Generic on purpose: never says whether the user or the password was wrong.
    const [formError, setFormError] = useState<"wrong" | "offline" | null>(null);
    const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null); // Set when login answered "confirm your email"
    const [loggingIn, setLoggingIn] = useState(false); // Disables the form: no double request

    const authContext = useAuth();

    async function handleLogin(event: React.FormEvent) {
        event.preventDefault();
        if (loggingIn) return;

        const found = {
            login: login.trim() ? undefined : "Informe o usuário.",
            password: password ? undefined : "Informe a senha."
        };
        setErrors(found);
        if (found.login || found.password) {
            requestAnimationFrame(() => document.querySelector<HTMLElement>("form [aria-invalid=true]")?.focus());
            return;
        }

        setFormError(null);
        setUnverifiedEmail(null);
        setLoggingIn(true);
        try {
            const result = await authService.login(login, password);

            authContext.login(result.token, result.user);
            return navigate(result.user.group ? "/dashboard" : "/onboarding");
        } catch (error) {
            // Right password, but the sign-up email was not confirmed yet (the API says so only after the right password).
            const notVerified = authService.getEmailNotVerified(error);
            if (notVerified) return setUnverifiedEmail(notVerified.email);

            // No answer at all = connection problem, not a wrong password.
            setFormError(isAxiosError(error) && !error.response ? "offline" : "wrong");
        } finally {
            setLoggingIn(false);
        }
    }

    const aside = (
        <div className="hidden lg:flex flex-1 justify-center bg-radial-[at_0%_90%] from-transparent from-10% via-brand/12 to-transparent to-90% h-screen">
            <div className="flex flex-col justify-center w-120 items-center gap-y-5">
                <div className="flex w-full">
                    {/* Card colors (bg-white, text-ink), so it follows dark mode like the other cards */}
                    <span className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-xs font-medium h-max bg-white text-ink border-1 border-slate-200">
                        <Sparkles size={16} className="text-green-600" />
                        Compartilhe com a família
                    </span>
                </div>

                <div className="flex flex-col w-full">
                    <h3 className="text-xl font-[600]">Finanças pessoais & compartilhadas.</h3>
                    <span className="text-neutral-600 text-sm">Mapeie cada despesa, compartilhe com seu grupo e veja seu balanço crescer — tudo em um único lugar.</span>
                </div>

                {/* Example card (no real data on the login page): hidden from screen readers. */}
                <div aria-hidden="true" className="flex flex-col w-full bg-white border-1 border-slate-200 p-6 shadow-lg rounded-3xl">
                    <div className="flex justify-between items-center w-full">
                        <span className="text-neutral-600 text-sm">Balanço <span className="text-xs">· exemplo</span></span>
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-[600] bg-green-100 text-green-700">
                            <TrendingUp size={14} />
                            +24,6%
                        </span>
                    </div>

                    <span className="text-3xl font-bold text-brand">{formatMoney("389600")}</span>

                    <div className="flex justify-between items-end w-full h-28 mt-8 gap-3">
                        {EXAMPLE_HEIGHTS.map((height, index) => (
                            <div key={index} className="flex-1 rounded-2xl bg-brand" style={{ height: `${height}%` }} />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <AuthCard
            title="Bem-vindo de volta"
            description="Faça login para gerenciar suas finanças."
            footer={<span>Ainda não tem conta? <Link to="/register" className={AUTH_LINK}>Criar conta</Link></span>}
            aside={aside}
        >
            <form className="flex flex-col gap-5" onSubmit={handleLogin} noValidate>
                {formError === "wrong" ? <FormAlert variant="error">Usuário ou senha incorretos.</FormAlert> : null}
                {formError === "offline" ? <FormAlert variant="error">Sem conexão. Verifique sua internet e tente de novo.</FormAlert> : null}

                {unverifiedEmail !== null ?
                    <FormAlert variant="warning" title="Confirme seu e-mail para entrar">
                        <span>Enviamos um link para <strong>{unverifiedEmail}</strong> quando você criou a conta.</span>
                        <div className="mt-2">
                            <ResendVerificationButton email={unverifiedEmail} />
                        </div>
                    </FormAlert>
                    : null}

                <Input
                    type="text"
                    label="Usuário"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={login}
                    disabled={loggingIn}
                    onChange={(e) => { setLogin(e.target.value); setErrors(current => ({ ...current, login: undefined })); }}
                    error={errors.login}
                />

                <div className="flex flex-col w-full gap-y-1">
                    <PasswordInput
                        label="Senha"
                        autoComplete="current-password"
                        value={password}
                        disabled={loggingIn}
                        onChange={(e) => { setPassword(e.target.value); setErrors(current => ({ ...current, password: undefined })); }}
                        error={errors.password}
                    />
                    <Link to="/forgot-password" className={`${AUTH_LINK} self-end text-xs`}>Esqueceu a senha?</Link>
                </div>

                <Button variant="primary" type="submit" disabled={loggingIn}>
                    {loggingIn ? "Entrando..." : "Entrar"}
                </Button>
            </form>
        </AuthCard>
    );
}

export default Main;

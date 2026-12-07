import { useState } from 'react';
import { useNavigate } from 'react-router';
import { isAxiosError } from 'axios';
import { Button } from '../components/Button';
import { Input, PasswordInput } from '../components/Input';
import * as authService from '../api/services/auth.service';
import { useAuth } from '../hooks/useAuth';
import { Icon } from '../components/Icon';
import { Sparkles, TrendingUp, TriangleAlert } from 'lucide-react';
import { ResendVerificationButton } from '../components/ResendVerificationButton';
import { useToast } from '../hooks/useToast';
import { formatMoney } from '../utils';

// "Balanço" example card: made-up bar heights (%), one bar per month.
const EXAMPLE_HEIGHTS = [45, 62, 38, 70, 55, 88];

function Main() {
    const navigate = useNavigate();

    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null); // Set when login answered "confirm your email"
    const [loggingIn, setLoggingIn] = useState(false); // Disables the button: no double request

    const authContext = useAuth();
    const { addToast } = useToast();

    async function handleLogin(event: React.FormEvent) {
        event.preventDefault();
        if (loggingIn) return;
        if (!login.trim() || !password) return addToast("Preencha o usuário e a senha.", "error");

        setUnverifiedEmail(null);
        setLoggingIn(true);
        try {
            const result = await authService.login(login, password);

            authContext.login(result.token, result.user);
            return navigate(result.user.group ? "/dashboard" : "/onboarding");
        } catch (error) {
            // Right password, but the sign-up email was not confirmed yet.
            const notVerified = authService.getEmailNotVerified(error);
            if (notVerified) return setUnverifiedEmail(notVerified.email);

            // No answer at all = connection problem, not a wrong password. The message stays generic about which field is wrong.
            if (isAxiosError(error) && !error.response) addToast("Não foi possível entrar. Verifique sua conexão e tente de novo.", "error");
            else addToast("Usuário ou senha incorretos.", "error");
        } finally {
            setLoggingIn(false);
        }
    }

    return (
        <div className="flex justify-center items-center min-h-screen bg-slate-50">
            <div className="flex flex-1 justify-center">
                <form className="flex flex-col justify-center w-full max-w-100 px-4 items-center gap-y-5" onSubmit={handleLogin} noValidate>
                    <div className="flex w-full items-center gap-3 mb-6">
                        <Icon />
                        <span className="font-[600] text-md">Anotado</span>
                    </div>

                    <div className="flex flex-col w-full">
                        <span className="font-[600] text-xl">Bem-vindo de volta</span>
                        <span className="text-sm text-neutral-600">Faça login para gerenciar suas finanças.</span>
                    </div>

                    <Input
                        type="text"
                        label="Usuário"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={login}
                        onChange={(e) => setLogin(e.target.value)}
                    />

                    <div className="flex flex-col w-full gap-y-1">
                        <PasswordInput
                            label="Senha"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                        <button type="button" className="self-end text-brand font-bold text-xs cursor-pointer hover:underline" onClick={() => navigate("/forgot-password")}>Esqueceu a senha?</button>
                    </div>

                    {unverifiedEmail !== null ?
                        <div className="flex flex-col w-full gap-3 p-4 bg-orange-50 border-1 border-orange-200 rounded-3xl text-orange-700">
                            <div className="flex gap-2 items-center">
                                <TriangleAlert size={18} className="shrink-0" />
                                <span className="text-sm">
                                    Confirme seu e-mail para entrar. Enviamos um link para <strong>{unverifiedEmail}</strong> quando você criou a conta.
                                </span>
                            </div>
                            <ResendVerificationButton email={unverifiedEmail} />
                        </div>
                        : null}

                    <div className="flex flex-row gap-x-3 flex-1 w-full">
                        <Button
                            variant="primary"
                            type="submit"
                            disabled={loggingIn}
                        >
                            {loggingIn ? "Entrando..." : "Entrar"}
                        </Button>
                    </div>

                    <span className="text-neutral-600 text-xs">Ainda não tem conta? <button type="button" className="text-brand font-bold cursor-pointer hover:underline" onClick={() => navigate("/register")}>Criar conta</button></span>
                </form>
            </div>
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
                            <span className="text-neutral-600 text-sm">Balanço</span>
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
        </div>
    );
}

export default Main;

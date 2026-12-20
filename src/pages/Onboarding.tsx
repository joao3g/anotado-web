import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Navigate, useNavigate } from 'react-router';
import { KeyRound, LogOut, Users } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Icon } from '../components/Icon';
import { CardSkeleton } from '../components/CardSkeleton';
import * as groupService from '../api/services/group.service';
import { getApiErrorMessage, getPlanLimit } from '../api/services/client';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { FormAlert } from '../components/FormAlert';

// Shows the invite code as "K7MZ-Q2PA" while typing or pasting ("k7mzq2pa" works too).
// Display only: the API removes the dash and spaces itself.
function formatCode(value: string) {
    const chars = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    return chars.length > 4 ? `${chars.slice(0, 4)}-${chars.slice(4)}` : chars;
}

// For a logged-in user without a family: join one with an invite code, or create a new one.
export default function OnboardingPage() {
    const navigate = useNavigate();
    const authContext = useAuth();
    const { addToast } = useToast();

    const [code, setCode] = useState("");
    const [familyName, setFamilyName] = useState("");
    const [submitting, setSubmitting] = useState<"join" | "create" | null>(null);
    const [codeError, setCodeError] = useState("");
    const [nameError, setNameError] = useState("");
    // Other failures (connection, server), shown inside the card that failed.
    const [formError, setFormError] = useState<{ form: "join" | "create", message: string } | null>(null);
    // 402: the family is at its plan's member limit (the API's pt-BR message). The typed code stays, so it can be tried again later.
    const [familyFullMessage, setFamilyFullMessage] = useState("");

    // Already in a family: nothing to do here.
    if (authContext.user?.group) return <Navigate to="/dashboard" replace />;

    async function finish(message: string) {
        await authContext.refreshUser();
        addToast(message, "success");
        navigate("/dashboard");
    }

    async function handleJoin(event: React.FormEvent) {
        event.preventDefault();
        if (submitting) return;
        const chars = code.replace("-", "");
        if (!chars) return showFieldError(setCodeError, "Digite o código da família.");
        if (chars.length < 8) return showFieldError(setCodeError, "O código tem 8 letras e números.");

        setFormError(null);
        setFamilyFullMessage("");
        setSubmitting("join");
        try {
            await groupService.joinFamily(code);
            await finish("Você entrou na família!");
        } catch (error) {
            const planLimit = getPlanLimit(error);
            // 404 = no family with this code (or a malformed one).
            if (isAxiosError(error) && error.response?.status === 404) showFieldError(setCodeError, "Código não encontrado. Confira com quem te convidou.");
            else if (planLimit) setFamilyFullMessage(planLimit.message);
            else setFormError({ form: "join", message: getApiErrorMessage(error, "Não foi possível entrar na família. Verifique sua conexão e tente de novo.") });
        } finally {
            setSubmitting(null);
        }
    }

    async function handleCreate(event: React.FormEvent) {
        event.preventDefault();
        if (submitting) return;
        if (!familyName.trim()) return showFieldError(setNameError, "Digite o nome da família.");

        setFormError(null);
        setSubmitting("create");
        try {
            await groupService.createFamily(familyName.trim());
            await finish("Família criada!");
        } catch (error) {
            setFormError({ form: "create", message: getApiErrorMessage(error, "Não foi possível criar a família. Verifique sua conexão e tente de novo.") });
        } finally {
            setSubmitting(null);
        }
    }

    // Error under the field, and focus on it so screen readers read it.
    function showFieldError(setter: (message: string) => void, message: string) {
        setter(message);
        requestAnimationFrame(() => document.querySelector<HTMLElement>("form [aria-invalid=true]")?.focus());
    }

    function logout() {
        authContext.logout();
        navigate("/login");
    }

    const firstName = authContext.user?.name?.split(" ")[0];

    return (
        <div className="flex justify-center min-h-screen bg-slate-50 px-4 py-8 md:items-center">
            <div className="flex flex-col w-full max-w-3xl gap-6">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <Icon />
                        <span className="font-[600] text-md">Anotado</span>
                    </div>

                    <button type="button" className="flex items-center gap-2 h-11 px-4 -mr-2 rounded-full text-sm text-neutral-600 hover:text-ink hover:bg-neutral-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand" onClick={logout}>
                        <LogOut size={16} aria-hidden="true" />
                        Sair
                    </button>
                </div>

                <main className="flex flex-col gap-6">
                <div className="flex flex-col">
                    <h1 className="text-2xl md:text-3xl font-[600] [overflow-wrap:anywhere]">{firstName ? `Olá, ${firstName}!` : "Olá!"}</h1>
                    <span className="text-sm text-neutral-600">Para começar, entre na família de alguém com o código de convite ou crie a sua.</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                    <CardSkeleton>
                        <form className="flex flex-col gap-4 h-full" onSubmit={handleJoin} noValidate>
                            <div className="flex items-center justify-center size-10 rounded-full bg-brand/10 text-brand">
                                <KeyRound size={20} />
                            </div>
                            <div className="flex flex-col">
                                <h2 className="text-lg font-[600]">Entrar com código</h2>
                                <span className="text-xs text-neutral-600">Peça o código a alguém da família. Ele fica em Configurações → Família.</span>
                            </div>
                            {formError?.form === "join" ? <FormAlert variant="error">{formError.message}</FormAlert> : null}
                            {familyFullMessage ?
                                <FormAlert variant="warning" title="Esta família está cheia">
                                    {`${familyFullMessage} Peça para alguém da família assinar o Premium, ou crie sua própria família.`}
                                </FormAlert>
                                : null}
                            <Input
                                type="text"
                                label="Código da família"
                                placeholder="Ex.: K7MZ-Q2PA"
                                autoCapitalize="characters"
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                                className="font-mono tracking-wider"
                                value={code}
                                disabled={submitting !== null}
                                onChange={(e) => { setCode(formatCode(e.target.value)); setCodeError(""); }}
                                error={codeError}
                            />
                            <div className="mt-auto">
                                <Button variant="primary" type="submit" disabled={submitting !== null}>
                                    {submitting === "join" ? "Entrando..." : "Entrar na família"}
                                </Button>
                            </div>
                        </form>
                    </CardSkeleton>

                    <CardSkeleton>
                        <form className="flex flex-col gap-4 h-full" onSubmit={handleCreate} noValidate>
                            <div className="flex items-center justify-center size-10 rounded-full bg-brand/10 text-brand">
                                <Users size={20} />
                            </div>
                            <div className="flex flex-col">
                                <h2 className="text-lg font-[600]">Criar família</h2>
                                <span className="text-xs text-neutral-600">Você começa sozinho e depois convida os outros com o código.</span>
                            </div>
                            {formError?.form === "create" ? <FormAlert variant="error">{formError.message}</FormAlert> : null}
                            <Input
                                type="text"
                                label="Nome da família"
                                placeholder="Ex.: Família Silva"
                                maxLength={60}
                                value={familyName}
                                disabled={submitting !== null}
                                onChange={(e) => { setFamilyName(e.target.value); setNameError(""); }}
                                error={nameError}
                            />
                            <div className="mt-auto">
                                <Button variant="secondary" type="submit" disabled={submitting !== null}>
                                    {submitting === "create" ? "Criando..." : "Criar família"}
                                </Button>
                            </div>
                        </form>
                    </CardSkeleton>
                </div>
                </main>
            </div>
        </div>
    );
}

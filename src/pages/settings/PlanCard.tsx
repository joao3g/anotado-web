import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Check, Sparkles, TriangleAlert } from 'lucide-react';
import { Button } from '../../components/Button';
import { SegmentedControl } from '../../components/Input';
import { FormAlert } from '../../components/FormAlert';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import ConfirmModal from '../../components/modals/DeleteConfirmModal';
import * as billingService from '../../api/services/billing.service';
import { getApiErrorMessage } from '../../api/services/client';
import { PLAN_PRICES, planName, type BillingCycle, type PlanSummary } from '../../api/types/plan';
import { planQuery } from '../../queries/group';
import { queryClient } from '../../queryClient';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { amountToCents, formatMoney } from '../../utils';
import { daysUntil, formatLongDate, limitState, nextMonthName } from '../../plan';
import { SettingsCard } from './SettingsCard';

// After Asaas sends the person back, the plan changes only when the backend gets Asaas' webhook
// (coming back is not proof of payment). So the plan is read again every 5 s, for up to 2 minutes.
const POLL_MS = 5_000;
const POLL_LIMIT_MS = 2 * 60_000;

type PaymentReturn = "SUCCESS" | "NOT_DONE" | null;

// ?pagamento=sucesso|cancelado|expirado, set by the Asaas return links.
function readPaymentReturn(search: string): PaymentReturn {
    const value = new URLSearchParams(search).get("pagamento");
    if (value === "sucesso") return "SUCCESS";
    if (value === "cancelado" || value === "expirado") return "NOT_DONE";
    return null;
}

const price = (cycle: BillingCycle) => formatMoney(String(amountToCents(PLAN_PRICES[cycle])));
// Yearly price per month, in integer cents rounded down (9900 / 12 -> 825): never more than the real price.
const yearlyPerMonth = formatMoney(String(Math.floor(amountToCents(PLAN_PRICES.YEARLY) / 12)));

// The "Plano" card, first in Settings > Família (anchor #plano). Shows only what the API says: never a guessed plan.
export function PlanCard(props: { isAdmin: boolean }) {
    const location = useLocation();
    const navigate = useNavigate();
    const authContext = useAuth();

    // Read once when the page opens; the param is then removed from the address (see below).
    const [paymentReturn] = useState(() => readPaymentReturn(location.search));
    const [pollTimedOut, setPollTimedOut] = useState(false);

    const summary = useQuery({ ...planQuery(), refetchInterval: (query) => {
        if (paymentReturn !== "SUCCESS" || pollTimedOut) return false;
        const plan = query.state.data?.plan;
        return plan?.tier === "PREMIUM" && plan.source === "PAID" ? false : POLL_MS;
    } });

    const paidPremium = summary.data?.plan.tier === "PREMIUM" && summary.data.plan.source === "PAID";
    const confirmed = paymentReturn === "SUCCESS" && paidPremium;

    // Remove ?pagamento= so a reload or a shared link does not show the message again. Keeps #plano,
    // replaces the history entry (Back does not return to it) and does not move the scroll.
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (!params.has("pagamento")) return;
        params.delete("pagamento");
        const search = params.toString();
        navigate({ pathname: location.pathname, search: search ? `?${search}` : "", hash: location.hash }, { replace: true, preventScrollReset: true });
    }, [location.pathname, location.search, location.hash, navigate]);

    useEffect(() => {
        if (paymentReturn !== "SUCCESS") return;
        const timer = setTimeout(() => setPollTimedOut(true), POLL_LIMIT_MS);
        return () => clearTimeout(timer);
    }, [paymentReturn]);

    // Premium confirmed: reload the logged-in user once, so the sidebar pill says "Premium".
    // A ref, not deps: refreshUser changes after it runs, which would call it again.
    const refreshedRef = useRef(false);
    const refreshUser = authContext.refreshUser;
    useEffect(() => {
        if (!confirmed || refreshedRef.current) return;
        refreshedRef.current = true;
        refreshUser().catch(() => undefined); // The pill updates on the next load anyway
    }, [confirmed, refreshUser]);

    if (summary.data === undefined) {
        if (summary.isError) {
            return (
                <SettingsCard title="Plano">
                    <p className="text-sm text-neutral-600">Não foi possível carregar o plano.</p>
                    <div className="w-full sm:w-max">
                        <Button variant="secondary" type="button" onClick={() => summary.refetch()} disabled={summary.isFetching}>
                            {summary.isFetching ? "Carregando..." : "Tentar novamente"}
                        </Button>
                    </div>
                </SettingsCard>
            );
        }

        return (
            <SettingsCard title="Plano">
                <div className="flex flex-col gap-3" aria-busy="true">
                    <LoadingSkeleton className="h-4 w-64 max-w-full rounded-lg" />
                    <LoadingSkeleton className="h-7 w-28 rounded-lg" />
                    {[0, 1, 2, 3].map(index => <LoadingSkeleton key={index} className="h-10 w-full rounded-lg" />)}
                </div>
            </SettingsCard>
        );
    }

    return (
        <PlanDetails
            summary={summary.data}
            isAdmin={props.isAdmin}
            paymentPending={paymentReturn === "SUCCESS" && !confirmed}
            paymentNote={
                confirmed ? <FormAlert variant="success">Premium ativado! Obrigado por apoiar o Anotado.</FormAlert>
                : paymentReturn === "SUCCESS" ?
                    <FormAlert variant="info">
                        {pollTimedOut
                            ? "O Asaas ainda não confirmou o pagamento. Pode levar mais alguns minutos: seu Premium aparece aqui assim que for confirmado."
                            : "Pagamento em análise. Assim que o Asaas confirmar, seu Premium aparece aqui."}
                    </FormAlert>
                : paymentReturn === "NOT_DONE" ?
                    <p role="status" className="p-4 rounded-2xl bg-neutral-100 text-sm text-neutral-700">O pagamento não foi concluído. Você pode tentar de novo quando quiser.</p>
                : null
            }
        />
    );
}

// paymentPending: back from Asaas, payment not confirmed yet. The subscribe form stays hidden, so nobody pays twice.
function PlanDetails(props: { summary: PlanSummary, isAdmin: boolean, paymentPending: boolean, paymentNote: React.ReactNode }) {
    const { plan, usage, limits, billing } = props.summary;
    const premium = plan.tier === "PREMIUM";
    const founder = plan.source === "FOUNDER";
    const until = plan.source === "PAID" ? plan.premiumUntil : null;
    const untilText = until ? formatLongDate(until) : "";

    // Plain Grátis has no description: the big "Grátis" says it. No renewal date while it renews (Asaas owns it).
    const description = founder ? "Premium para sempre, como agradecimento por usar o Anotado desde o começo."
        : premium && until && !billing.active ? `Assinatura cancelada. O Premium vai até ${untilText}.`
        : premium ? "Sua família usa o Premium."
        : until ? `Sua família usa o plano Grátis. O Premium terminou em ${untilText}.`
        : undefined;

    // Paid Premium that will not renew and ends within 7 days (Brazil dates). The date is in the description.
    const daysLeft = premium && until && !billing.active ? daysUntil(until) : null;
    const endingSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
    const allUnlimited = limits.members === null && limits.cards === null && limits.recurrences === null;

    return (
        <SettingsCard title="Plano" description={description}>
            {props.paymentNote}

            {endingSoon ?
                <FormAlert variant="warning" title={daysLeft === 0 ? "Termina hoje." : daysLeft === 1 ? "Falta 1 dia." : `Faltam ${daysLeft} dias.`}>
                    Depois, a família volta ao plano Grátis, sem perder nada.
                </FormAlert>
                : null}

            <div className="flex flex-wrap items-center gap-2">
                {premium ? <Sparkles size={16} className="text-brand shrink-0" aria-hidden="true" /> : null}
                <span className="text-xl font-[600]">{planName(plan)}</span>
                {founder ? <span className="rounded-full px-2 py-0.5 text-xs font-[600] bg-brand/10 text-brand">Fundador</span> : null}
            </div>

            <ul className="flex flex-col">
                {premium && allUnlimited ?
                    <li className="py-3 border-t-1 border-slate-200 first:border-t-0 first:pt-0 text-sm">Pessoas, cartões e recorrências sem limite.</li>
                    : <>
                        <UsageRow label="Pessoas na família" used={usage.members} limit={limits.members} premium={premium} />
                        <UsageRow label="Cartões" used={usage.cards} limit={limits.cards} premium={premium} />
                        <UsageRow label="Recorrências ativas" used={usage.recurrences} limit={limits.recurrences} premium={premium} />
                    </>}
                <UsageRow label="Conferir fatura" used={usage.invoiceChecksThisMonth} limit={limits.invoiceChecks} premium={premium} monthly />
            </ul>

            {!premium ?
                <>
                    <div className="flex flex-col gap-2 p-4 rounded-3xl bg-brand/5">
                        <span className="text-sm font-[600]">O que o Premium adiciona</span>
                        <ul className="flex flex-col gap-1.5 text-sm">
                            {["Pessoas sem limite na família", "Cartões sem limite", "Recorrências sem limite", "15 conferências de fatura por mês"].map(item => (
                                <li key={item} className="flex items-start gap-2">
                                    <Check size={16} className="text-brand shrink-0 mt-0.5" aria-hidden="true" />
                                    {item}
                                </li>
                            ))}
                        </ul>
                        <span className="text-sm mt-1">Um só preço para a família toda.</span>
                    </div>
                    <span className="text-xs text-neutral-600">Despesas, entradas, categorias, painel e o bot no WhatsApp e no Telegram continuam ilimitados no Grátis.</span>
                </>
                : null}

            <Subscription summary={props.summary} isAdmin={props.isAdmin} untilText={untilText} paymentPending={props.paymentPending} />
        </SettingsCard>
    );
}

function UsageRow(props: { label: string, used: number, limit: number | null, premium: boolean, monthly?: boolean }) {
    const state = limitState(props.used, props.limit);
    const renews = props.monthly ? `Renova em 1º de ${nextMonthName()}.` : "";

    const value = state === "unlimited" ? `${props.used} · sem limite`
        : state === "above" ? `${props.used} de ${props.limit} · acima do limite`
        : state === "at" ? `${props.used} de ${props.limit} · limite`
        : `${props.used} de ${props.limit}${props.monthly ? " este mês" : ""}`;

    const meta = state === "above" ? "Nada foi apagado. Para adicionar outro, é preciso ficar abaixo do limite ou ter o Premium."
        : state === "at" ? [props.premium ? "Limite do mês." : "Limite do plano Grátis.", renews].filter(Boolean).join(" ")
        : renews;

    return (
        <li className="flex flex-col gap-1.5 py-3 border-t-1 border-slate-200 first:border-t-0 first:pt-0">
            <div className="flex justify-between items-start gap-3">
                <span className="text-sm min-w-0">{props.label}</span>
                <span className={`flex items-center gap-1 text-sm font-[600] text-right tabular-nums ${state === "above" ? "text-orange-700" : ""}`}>
                    {state === "above" ? <TriangleAlert size={14} className="shrink-0" aria-hidden="true" /> : null}
                    {value}
                </span>
            </div>
            {meta ? <span className="text-xs text-neutral-600">{meta}</span> : null}
        </li>
    );
}

// Subscribe, see or cancel the subscription. Founders have nothing to do here.
// Only admins act (the API checks it too); members are told who can.
function Subscription(props: { summary: PlanSummary, isAdmin: boolean, untilText: string, paymentPending: boolean }) {
    const { plan, billing } = props.summary;
    const { addToast } = useToast();
    const [confirmOpen, setConfirmOpen] = useState(false);

    if (plan.source === "FOUNDER") return null;

    async function handleCancel() {
        try {
            await billingService.cancelSubscription();
            setConfirmOpen(false);
            addToast(props.untilText ? `Assinatura cancelada. O Premium continua até ${props.untilText}.` : "Assinatura cancelada.", "success");
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível cancelar agora. Tente de novo."), "error");
        } finally {
            await queryClient.invalidateQueries({ queryKey: planQuery().queryKey });
        }
    }

    if (billing.active) {
        // No renewal date on purpose: Asaas decides it, a guessed date could be wrong.
        const line = billing.cycle === "YEARLY" ? `Assinatura anual · ${price("YEARLY")} por ano · renova automaticamente.`
            : billing.cycle === "MONTHLY" ? `Assinatura mensal · ${price("MONTHLY")} por mês · renova automaticamente.`
            : "Assinatura ativa · renova automaticamente.";

        return (
            <>
                {confirmOpen ?
                    <ConfirmModal
                        title="Cancelar a assinatura?"
                        description={props.untilText
                            ? `A família continua Premium até ${props.untilText}. Depois volta ao plano Grátis, sem perder nada. Para voltar a assinar, espere o Premium terminar.`
                            : "Depois do período pago, a família volta ao plano Grátis, sem perder nada. Para voltar a assinar, espere o Premium terminar."}
                        confirmLabel="Cancelar assinatura"
                        pendingLabel="Cancelando..."
                        cancelLabel="Manter assinatura"
                        onDelete={handleCancel}
                        onClose={() => setConfirmOpen(false)}
                    />
                    : null}

                <div className="flex flex-col gap-3 pt-4 border-t-1 border-slate-200">
                    <p className="text-sm">{line}</p>
                    {props.isAdmin ?
                        <div className="w-full sm:w-max">
                            <Button variant="secondary" type="button" onClick={() => setConfirmOpen(true)}>Cancelar assinatura</Button>
                        </div>
                        : null}
                </div>
            </>
        );
    }

    if (plan.tier === "PREMIUM") return null; // Canceled, still Premium: the description says until when

    if (!billing.enabled) return <p className="text-sm text-neutral-600">A assinatura pelo app chega em breve.</p>;
    if (!props.isAdmin) return <p className="text-sm text-neutral-600">Peça para um admin da família assinar.</p>;
    // Payment waiting for Asaas: no form until a later visit, so the family is not charged twice.
    if (props.paymentPending) return null;

    return <SubscribeForm />;
}

function checkoutErrorMessage(error: unknown) {
    const fallback = "Não foi possível abrir o pagamento. Tente de novo.";
    if (!isAxiosError(error) || !error.response) return fallback;

    const { status, data } = error.response;
    if (status === 409 && data?.code === "ALREADY_SUBSCRIBED") return "Sua família já tem uma assinatura ativa.";
    if (status === 429) return "Muitas tentativas. Tente de novo em alguns minutos.";
    if (status === 503) return "Pagamentos indisponíveis no momento. Tente de novo mais tarde.";
    if (status === 409 || status === 403) return getApiErrorMessage(error, fallback); // FOUNDER, NOT_ADMIN: pt-BR from the API

    return fallback;
}

function SubscribeForm() {
    const [cycle, setCycle] = useState<BillingCycle>("MONTHLY");
    const [opening, setOpening] = useState(false);
    const [error, setError] = useState("");

    // Back from the Asaas page may restore this page from the browser cache, still "Abrindo pagamento...".
    useEffect(() => {
        const handlePageShow = (event: PageTransitionEvent) => { if (event.persisted) setOpening(false); };
        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, []);

    async function handleSubscribe() {
        if (opening) return;
        setError("");
        setOpening(true);

        try {
            const url = await billingService.startCheckout(cycle);
            // The address comes from our API; still, never leave the app for anything but an https page.
            if (!/^https:\/\//i.test(url)) throw new Error("Unexpected checkout URL");
            window.location.assign(url); // The button keeps "Abrindo pagamento..." while the browser leaves
        } catch (error) {
            setError(checkoutErrorMessage(error));
            setOpening(false);
            // The state may have changed (subscribed on another device, payments turned off): show the real one.
            queryClient.invalidateQueries({ queryKey: planQuery().queryKey });
        }
    }

    return (
        <div className="flex flex-col gap-3">
            {error ? <FormAlert variant="error">{error}</FormAlert> : null}
            <SegmentedControl<BillingCycle>
                label="Cobrança"
                options={[
                    { value: "MONTHLY", label: `Mensal · ${price("MONTHLY")}/mês` },
                    { value: "YEARLY", label: `Anual · ${price("YEARLY")}/ano` },
                ]}
                value={cycle}
                onChange={setCycle}
            />
            {cycle === "YEARLY" ? <span className="text-xs text-neutral-600">{`Anual sai por ${yearlyPerMonth}/mês.`}</span> : null}
            <div className="w-full sm:w-max">
                <Button variant="primary" type="button" onClick={handleSubscribe} disabled={opening}>
                    <Sparkles size={16} aria-hidden="true" />
                    {opening ? "Abrindo pagamento..." : cycle === "YEARLY" ? `Assinar por ${price("YEARLY")}/ano` : `Assinar por ${price("MONTHLY")}/mês`}
                </Button>
            </div>
            <span className="text-xs text-neutral-600">O pagamento é feito na página do Asaas. O Premium começa assim que o Asaas confirmar.</span>
        </div>
    );
}

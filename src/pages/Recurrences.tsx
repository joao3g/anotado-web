import { useId, useRef, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { useQuery } from '@tanstack/react-query';
import { Ban, CheckCircle2, Circle, Edit, Plus, Repeat, XCircle } from 'lucide-react';
import type { Recurrence } from '../api/types/recurrence';
import { cancelRecurrence } from '../api/services/recurrence.service';
import { recurrencesQuery, invalidateAfterRecurrenceChange } from '../queries/recurrences';
import { planQuery } from '../queries/group';
import { PlanLimitNote } from '../components/PlanLimitNote';
import { limitState } from '../plan';
import { AddOrEditRecurrenceModal } from '../components/modals/AddOrEditRecurrenceModal';
import DeleteModal from '../components/modals/DeleteConfirmModal';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { CardSkeleton } from '../components/CardSkeleton';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LoadError } from '../components/LoadError';
import { DropdownMenu } from '../components/DropdownMenu';
import { useToast } from '../hooks/useToast';
import { amountToCents, formatMoney, UNCATEGORIZED_COLOR, UNCATEGORIZED_TITLE } from '../utils';
import { PaymentMethodBadge } from '../components/PaymentMethodBadge';
import { cardLabel } from '../api/types/card';

type Filter = "ACTIVE" | "ENDED";

// Dates come as UTC midnight ("2026-12-04T00:00:00.000Z"). Show them in UTC so Brazil (UTC-3) never sees the day before.
// Same short format as the other lists ("5 de dez."); the year only when it is not this year ("5 de jan. de 2027").
const formatDate = (isoDate: string) => {
    const date = new Date(isoDate);
    const sameYear = date.getUTCFullYear() === new Date().getFullYear();
    return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
};

// API money ("150.00", sometimes "150") -> "R$ 150,00", through integer cents.
const money = (amount: string) => formatMoney(String(amountToCents(amount)));

// Ended rows: icon + text, neutral (a canceled series is not an error).
const STATUS_BADGE = {
    FINISHED: { label: "Encerrada", icon: <CheckCircle2 size={12} /> },
    CANCELED: { label: "Cancelada", icon: <Ban size={12} /> }
} as const;

function StatusBadge({ recurrence }: { recurrence: Recurrence }) {
    if (recurrence.status === "ACTIVE") return null;
    const status = STATUS_BADGE[recurrence.status];
    return <Badge variant="default"><span className="flex items-center gap-1">{status.icon}{status.label}</span></Badge>;
}

// "1 de 10 · faltam 9" with a thin bar; "Sem fim" for never-ending series.
function Progress({ recurrence, remaining }: { recurrence: Recurrence, remaining?: "count" | "money" }) {
    if (recurrence.totalInstallments === null) {
        return <span className="flex items-center gap-1 text-xs text-neutral-600 whitespace-nowrap"><Repeat size={12} aria-hidden="true" /> Sem fim</span>;
    }
    const total = recurrence.totalInstallments;
    const left = total - recurrence.pastCount;
    const leftText = left <= 0 ? "" : remaining === "money" && recurrence.remainingAmount !== null
        ? ` · faltam ${money(recurrence.remainingAmount)}`
        : ` · faltam ${left}`;
    return (
        <div className="flex flex-col gap-1 min-w-0">
            <div
                role="progressbar"
                aria-label={`Parcelas vencidas de ${recurrence.title}`}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={recurrence.pastCount}
                className="h-1.5 w-full max-w-32 rounded-full bg-neutral-100 overflow-hidden"
            >
                <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, recurrence.pastCount * 100 / total)}%` }} />
            </div>
            <span className="text-xs text-neutral-600 whitespace-nowrap">{`${recurrence.pastCount} de ${total}${leftText}`}</span>
        </div>
    );
}

function RecurrencesSkeleton() {
    return (
        <CardSkeleton padding={{ left: 0, right: 0 }}>
            <div className="flex gap-2 px-4 md:px-6 pb-4 border-b-1 border-slate-200">
                <LoadingSkeleton className="h-9 w-24 rounded-full" />
                <LoadingSkeleton className="h-9 w-28 rounded-full" />
            </div>
            <div className="flex flex-col">
                {[0, 1, 2, 3].map(index => (
                    <div key={`recurrences-skeleton-row-${index}`} className="flex justify-between items-start py-3 px-4 md:px-6 gap-6 border-b-1 border-slate-200 last:border-0">
                        <div className="flex flex-col gap-2 flex-1">
                            <LoadingSkeleton className="h-5 w-40 rounded-lg" />
                            <LoadingSkeleton className="h-3 w-56 rounded-lg" />
                            <LoadingSkeleton className="h-1.5 w-32 rounded-full" />
                        </div>
                        <LoadingSkeleton className="h-4 w-20 rounded-lg" />
                    </div>
                ))}
            </div>
        </CardSkeleton>
    );
}

// Real tabs: ←/→ move between them (and choose), screen readers hear "tab, selected, 1 of 2".
function Tabs(props: { value: Filter, onChange: (value: Filter) => void, counts: Record<Filter, number> }) {
    const refs = useRef<Record<Filter, HTMLButtonElement | null>>({ ACTIVE: null, ENDED: null });
    const tabs: { value: Filter, label: string }[] = [
        { value: "ACTIVE", label: `Ativas (${props.counts.ACTIVE})` },
        { value: "ENDED", label: `Encerradas (${props.counts.ENDED})` }
    ];

    function handleKeyDown(event: React.KeyboardEvent) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        const index = tabs.findIndex(tab => tab.value === props.value);
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        props.onChange(tabs[next].value);
        refs.current[tabs[next].value]?.focus();
    }

    return (
        <div role="tablist" aria-label="Filtrar recorrências" className="flex gap-1" onKeyDown={handleKeyDown}>
            {tabs.map(tab => {
                const selected = tab.value === props.value;
                return (
                    <button
                        key={tab.value}
                        ref={element => { refs.current[tab.value] = element; }}
                        type="button"
                        role="tab"
                        id={`recurrences-tab-${tab.value}`}
                        aria-selected={selected}
                        aria-controls="recurrences-panel"
                        tabIndex={selected ? 0 : -1}
                        className={`h-11 md:h-9 px-4 rounded-full text-sm font-[600] cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${selected ? "bg-brand/10 text-brand" : "text-neutral-600 hover:bg-neutral-100 hover:text-ink"}`}
                        onClick={() => props.onChange(tab.value)}
                    >
                        {tab.label}
                    </button>
                );
            })}
        </div>
    );
}

export default function Main() {
    const { addToast } = useToast();

    const query = useQuery(recurrencesQuery());

    const [filter, setFilter] = useState<Filter>("ACTIVE");
    const [selectedRecurrence, setSelectedRecurrence] = useState<Recurrence>();
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const [canceling, setCanceling] = useState(false);

    const active = query.data?.filter(recurrence => recurrence.status === "ACTIVE") ?? [];
    const ended = query.data?.filter(recurrence => recurrence.status !== "ACTIVE") ?? [];
    const visible = filter === "ACTIVE" ? active : ended;

    // Plan limit on active recurrences, counted by the API (invalidated after every change). Adding is blocked
    // at or above it; editing and canceling stay. Unknown plan = nothing blocked (the API still refuses with 402).
    const planSummary = useQuery(planQuery()).data;
    const recurrenceLimit = planSummary?.limits.recurrences ?? null;
    const recurrenceLimitState = planSummary ? limitState(planSummary.usage.recurrences, recurrenceLimit) : "unlimited";
    const atRecurrenceLimit = recurrenceLimitState === "at" || recurrenceLimitState === "above";
    const limitNoteId = useId();

    // Sum of active installment values in integer cents ("150.00" -> 15000): exact, no float.
    // amountToCents also handles amounts sent without 2 decimals ("150" -> 15000).
    const activeMonthlyCents = active.reduce((acc, recurrence) => acc + amountToCents(recurrence.amount), 0);

    function closeModals() {
        setSelectedRecurrence(undefined);
        setAddModalOpen(false);
        setCancelModalOpen(false);
    }

    async function handleSaved() {
        closeModals();
        await invalidateAfterRecurrenceChange();
    }

    async function cancelSelectedRecurrence() {
        if (!selectedRecurrence || canceling) return;

        setCanceling(true);
        try {
            await cancelRecurrence(selectedRecurrence.id);
            addToast(`Recorrência "${selectedRecurrence.title}" cancelada.`, "success");
            closeModals();
            await invalidateAfterRecurrenceChange();
        } catch {
            addToast(`Falha ao cancelar "${selectedRecurrence.title}"!`, "error");
        } finally {
            setCanceling(false);
        }
    }

    // Says exactly what goes away: count, from when and how much (all from the API, which removes the
    // installments due after today, Brazil date). Past ones stay.
    function cancelDescription(recurrence: Recurrence) {
        if (recurrence.futureCount === 0) return "Nenhuma parcela futura será removida. A recorrência deixará de gerar novas parcelas.";

        const plural = recurrence.futureCount > 1;
        const what = plural ? `As ${recurrence.futureCount} parcelas futuras` : "A parcela futura";
        const from = recurrence.nextDueDate ? (plural ? `, a partir de ${formatDate(recurrence.nextDueDate)}` : ` de ${formatDate(recurrence.nextDueDate)}`) : "";
        const total = recurrence.remainingAmount !== null ? `, ${plural ? "somando" : "de"} ${money(recurrence.remainingAmount)},` : "";
        const verb = plural ? "serão removidas" : "será removida";
        const endless = recurrence.totalInstallments === null ? " e a recorrência deixa de criar novas" : "";

        return `${what}${from}${total} ${verb}${endless}. As parcelas já vencidas são mantidas. Essa ação não pode ser desfeita.`;
    }

    function menuItems(recurrence: Recurrence) {
        return [
            { label: "Editar", icon: <Edit size={16} />, onSelect: () => { setSelectedRecurrence(recurrence); setAddModalOpen(true); } },
            "separator" as const,
            { label: "Cancelar recorrência", icon: <XCircle size={16} />, destructive: true, onSelect: () => { setSelectedRecurrence(recurrence); setCancelModalOpen(true); } }
        ];
    }

    return (
        <>
            {addModalOpen ?
                <AddOrEditRecurrenceModal
                    onClose={closeModals}
                    onSuccess={handleSaved}
                    data={selectedRecurrence}
                />
                : null}

            {cancelModalOpen && selectedRecurrence ?
                <DeleteModal
                    title={`Cancelar a recorrência "${selectedRecurrence.title}"?`}
                    description={cancelDescription(selectedRecurrence)}
                    onDelete={cancelSelectedRecurrence}
                    onClose={closeModals}
                    // "Cancelar" next to a red "Deletar" read as two ways to cancel: name both actions.
                    confirmLabel="Cancelar recorrência"
                    pendingLabel="Cancelando..."
                    cancelLabel="Manter recorrência"
                />
                : null}

            <div className="flex flex-col items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Recorrências
                        </span>
                        {query.isPending ?
                            <LoadingSkeleton className="h-4 w-56 rounded-lg my-1" />
                            : query.isError ? null :
                            <span className="text-sm/6 text-neutral-600">
                                {`${active.length} ativa${active.length === 1 ? "" : "s"} · ${formatMoney(String(activeMonthlyCents))} por mês`}
                            </span>
                        }
                    </div>

                    {/* Not while the list failed: there, only "Tentar novamente". */}
                    {query.isError ? null : <div className="flex flex-col gap-1.5 w-full md:w-max md:max-w-xs md:items-end md:text-right">
                        <div className="w-full md:w-max">
                            <Button
                                variant="primary"
                                onClick={() => {
                                    setSelectedRecurrence(undefined);
                                    setAddModalOpen(true);
                                }}
                                disabled={atRecurrenceLimit}
                                describedBy={atRecurrenceLimit ? limitNoteId : undefined}
                            >
                                <Plus size={16} strokeWidth={3} />
                                Nova recorrência
                            </Button>
                        </div>
                        {recurrenceLimitState === "at" ?
                            <PlanLimitNote id={limitNoteId}>{`A família já usou as ${recurrenceLimit} recorrências do plano Grátis.`}</PlanLimitNote>
                            : recurrenceLimitState === "above" ?
                                <PlanLimitNote id={limitNoteId}>{`A família tem ${planSummary?.usage.recurrences} recorrências ativas e o plano Grátis permite ${recurrenceLimit}. As recorrências continuam funcionando.`}</PlanLimitNote>
                                : null}
                    </div>}
                </div>

                {query.isPending ?
                    <div className="w-full">
                        <RecurrencesSkeleton />
                    </div>
                    : query.isError ?
                        <div className="w-full">
                            <LoadError title="Não foi possível carregar as recorrências" retrying={query.isFetching} onRetry={() => query.refetch()} />
                        </div>
                        :
                        <div className="w-full">
                            <CardSkeleton padding={{ left: 0, right: 0 }}>
                                <div className="px-4 md:px-6 pb-4 border-b-1 border-slate-200">
                                    <Tabs value={filter} onChange={setFilter} counts={{ ACTIVE: active.length, ENDED: ended.length }} />
                                </div>

                                <div role="tabpanel" id="recurrences-panel" aria-labelledby={`recurrences-tab-${filter}`}>
                                {visible.length ?
                                    <>
                                        {/* Desktop (xl and up): a real table */}
                                        <table className="hidden xl:table w-full border-collapse">
                                            <thead>
                                                <tr className="border-b-1 border-slate-200 text-sm text-neutral-600">
                                                    <th scope="col" className="py-3 pl-6 pr-3 text-left font-[400]">Descrição</th>
                                                    <th scope="col" className="py-3 px-3 text-left font-[400]">Categoria</th>
                                                    <th scope="col" className="py-3 px-3 text-left font-[400]">Pagamento</th>
                                                    <th scope="col" className="py-3 px-3 text-right font-[400]">Parcela</th>
                                                    <th scope="col" className="py-3 px-3 text-left font-[400] whitespace-nowrap">Progresso</th>
                                                    <th scope="col" className="py-3 px-3 text-left font-[400] whitespace-nowrap">Próx. venc.</th>
                                                    <th scope="col" className="py-3 px-3 text-right font-[400]">Restante</th>
                                                    <th scope="col" className="w-14 pr-4"><span className="sr-only">Ações</span></th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {visible.map(recurrence => {
                                                    const categoryColor = `#${recurrence.category?.color ?? UNCATEGORIZED_COLOR}`;
                                                    return (
                                                        <tr key={recurrence.id} className="border-b-1 border-slate-200 last:border-0">
                                                            <td className="py-3 pl-6 pr-3 align-middle">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="text-base font-[600] break-words">{recurrence.title}</span>
                                                                    <StatusBadge recurrence={recurrence} />
                                                                </div>
                                                                <span className="block text-[11px] text-neutral-600">{recurrence.description || `Desde ${formatDate(recurrence.startDate)}`}</span>
                                                            </td>
                                                            <td className="py-3 px-3 align-middle">
                                                                <span className="flex items-center gap-2 text-sm text-neutral-600">
                                                                    <Circle size={10} color={categoryColor} fill={categoryColor} className="shrink-0" />
                                                                    {recurrence.category?.title ?? UNCATEGORIZED_TITLE}
                                                                </span>
                                                            </td>
                                                            <td className="py-3 px-3 align-middle">
                                                                <PaymentMethodBadge paymentMethod={recurrence.paymentMethod} card={recurrence.card} />
                                                            </td>
                                                            <td className="py-3 px-3 align-middle text-right text-sm font-semibold text-red-600 whitespace-nowrap tabular-nums">{`-${money(recurrence.amount)}`}</td>
                                                            <td className="py-3 px-3 align-middle"><Progress recurrence={recurrence} /></td>
                                                            <td className="py-3 px-3 align-middle text-sm text-neutral-600 whitespace-nowrap">{recurrence.nextDueDate ? formatDate(recurrence.nextDueDate) : "—"}</td>
                                                            <td className="py-3 px-3 align-middle text-right text-sm text-neutral-600 whitespace-nowrap tabular-nums">{recurrence.remainingAmount !== null ? money(recurrence.remainingAmount) : "—"}</td>
                                                            <td className="py-1 pr-4 w-14 align-middle">
                                                                {recurrence.status === "ACTIVE" ? <DropdownMenu label={`Mais opções para ${recurrence.title}`} items={menuItems(recurrence)} /> : null}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>

                                        {/* Phones and tablets: 3 short lines per row */}
                                        <ul className="xl:hidden">
                                            {visible.map(recurrence => {
                                                const categoryColor = `#${recurrence.category?.color ?? UNCATEGORIZED_COLOR}`;
                                                return (
                                                    <li key={recurrence.id} className="flex items-start gap-2 py-3 pl-4 md:pl-6 pr-2 md:pr-3 border-b-1 border-slate-200 last:border-0">
                                                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                                                            <div className="flex justify-between items-start gap-3">
                                                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                                    <span className="text-base font-[600] break-words min-w-0">{recurrence.title}</span>
                                                                    <StatusBadge recurrence={recurrence} />
                                                                </div>
                                                                <span className="font-semibold text-sm text-red-600 whitespace-nowrap tabular-nums shrink-0 pt-0.5">{`-${money(recurrence.amount)}`}</span>
                                                            </div>
                                                            <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-600">
                                                                <Circle size={10} color={categoryColor} fill={categoryColor} className="shrink-0" />
                                                                <span>{recurrence.category?.title ?? UNCATEGORIZED_TITLE}</span>
                                                                <span aria-hidden="true">·</span>
                                                                <span>{recurrence.card ? cardLabel(recurrence.card) : recurrence.paymentMethod === "DEBIT" ? "Débito" : "Vale"}</span>
                                                                {recurrence.nextDueDate ? <><span aria-hidden="true">·</span><span className="whitespace-nowrap">{`Próx. ${formatDate(recurrence.nextDueDate)}`}</span></> : null}
                                                            </span>
                                                            <Progress recurrence={recurrence} remaining="money" />
                                                        </div>
                                                        {recurrence.status === "ACTIVE" ? <DropdownMenu label={`Mais opções para ${recurrence.title}`} items={menuItems(recurrence)} /> : null}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </>
                                    :
                                    <EmptyState
                                        framed={false}
                                        icon={<Repeat size={24} />}
                                        title={filter === "ACTIVE" ? "Nenhuma recorrência ativa" : "Nenhuma recorrência encerrada"}
                                        description={filter === "ACTIVE" ?
                                            "Cadastre compras parceladas, aluguel ou assinaturas uma vez só. Cada parcela aparece em Despesas no mês do vencimento."
                                            : "Recorrências que terminaram ou foram canceladas aparecem aqui."}
                                    />
                                }
                                </div>
                            </CardSkeleton>
                        </div>
                }
            </div>
        </>
    );
}

import { useId, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useLoaderData, useNavigate } from "react-router";
import { isAxiosError } from 'axios';
import { DropdownMenu } from '../components/DropdownMenu';
import { Button } from '../components/Button';
import { CalendarDays, CreditCard, Edit, FileSearch, Plus, RefreshCw, Trash, TriangleAlert } from 'lucide-react';
import DeleteModal from '../components/modals/DeleteConfirmModal';
import { useToast } from '../hooks/useToast';
import { amountToCents, formatMoney } from '../utils';
import { CardSkeleton } from '../components/CardSkeleton';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useDate } from '../hooks/useDate';
import { cardLabel, type Card } from '../api/types/card';
import { AddOrEditCardModal } from '../components/modals/AddOrEditCardModal';
import { deleteCard } from '../api/services/card.service';
import { cardsQuery } from '../queries/cards';
import { CardIcon } from '../components/Icon';
import { queryClient } from '../Routes';
import { expensesByMonthQuery } from '../queries/expenses';
import { invalidateAfterRecurrenceChange } from '../queries/recurrences';
import { planQuery } from '../queries/group';
import { PlanLimitNote } from '../components/PlanLimitNote';
import { limitState } from '../plan';

// "YYYY-MM-DD" from numbers. Date.UTC handles month -1 (December of the year before). No local time zone involved.
const isoDay = (year: number, monthIndex: number, day: number) => new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);

// "3 de dez." ("27 de dez. de 2026" when not this year). Read in UTC: the string is a calendar day, not an instant.
function shortDate(iso: string, thisYear: number) {
    const date = new Date(`${iso}T00:00:00Z`);
    return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(date.getUTCFullYear() === thisYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}

// Closing and due dates of the invoice due in the selected month. Same rule as the backend
// (calculateNextInvoiceDate): due on dueDay of that month; it closed on closingDay of the same month when
// dueDay > closingDay, else of the month before. Purchases on the closing day already go to the next invoice.
function invoiceDates(card: Card, year: number, monthIndex: number) {
    return {
        closing: isoDay(year, card.dueDay > card.closingDay ? monthIndex : monthIndex - 1, card.closingDay),
        due: isoDay(year, monthIndex, card.dueDay)
    };
}

// Past tense once it happened (Brazil date): on the closing day the invoice is already closed;
// on the due day it can still be paid.
function invoiceDatesText(card: Card, year: number, monthIndex: number) {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    const thisYear = Number(today.slice(0, 4));
    const { closing, due } = invoiceDates(card, year, monthIndex);
    return `${closing <= today ? "Fechou" : "Fecha"} ${shortDate(closing, thisYear)} · ${due < today ? "Venceu" : "Vence"} ${shortDate(due, thisYear)}`;
}

export default function Main() {
    const data = useLoaderData<{
        cards: Card[]
    }>();

    const { addToast } = useToast();
    const navigate = useNavigate();

    const { currentDate } = useDate();
    const [selectedCard, setSelectedCard] = useState<Card>();

    const [addOrEditModalOpen, setAddOrEditModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    // 409: the card still has expenses or recurrences. Shown inside the delete dialog.
    const [deleteInUse, setDeleteInUse] = useState(false);

    const queries = useQueries({
        queries: [
            expensesByMonthQuery(currentDate),
            {
                ...cardsQuery(),
                initialData: data.cards
            }
        ]
    });

    const expenses = queries[0].data;
    const cards = queries[1].data;

    // Plan limit: adding is blocked at or above it; existing cards keep working. Unknown plan = nothing blocked
    // (the API still refuses with 402). The count comes from the list, so a delete frees the button at once.
    const cardLimit = useQuery(planQuery()).data?.limits.cards ?? null;
    const cardLimitState = cards ? limitState(cards.length, cardLimit) : "unlimited";
    const atCardLimit = cardLimitState === "at" || cardLimitState === "above";
    const limitNoteId = useId();

    const isLoadingExpenses = queries[0].isPending;
    // Failed: the totals are unknown. Showing R$ 0,00 would be a wrong number.
    const expensesFailed = queries[0].isError;

    const monthName = currentDate.toLocaleDateString("pt-BR", { month: "long" });
    const year = currentDate.getFullYear();
    const monthIndex = currentDate.getMonth();

    // Invoice of the selected month: expenses are already filtered by dueDate (the invoice date) on the backend.
    // Summed in integer cents, so no float rounding.
    function invoiceOf(card: Card) {
        const cardExpenses = expenses?.filter(expense => expense.card?.id === card.id) ?? [];

        return {
            count: cardExpenses.length,
            totalCents: cardExpenses.reduce((acc, expense) => acc + amountToCents(expense.amount), 0)
        };
    }

    function closeDeleteModal() {
        setDeleteModalOpen(false);
        setDeleteInUse(false);
        setSelectedCard(undefined);
    }

    async function deleteSelectedCard() {
        try {
            if (selectedCard) await deleteCard(selectedCard.id);

            addToast(`Cartão "${selectedCard?.title}" excluído.`, "success");

            queryClient.setQueryData(cardsQuery().queryKey, (oldValue: Card[]) =>
                oldValue.filter(card => card.id !== selectedCard?.id));
            queryClient.invalidateQueries({ queryKey: planQuery().queryKey }); // Cards count toward the plan limit

            closeDeleteModal();
        } catch (error) {
            if (isAxiosError(error) && error.response?.status === 409) {
                setDeleteInUse(true); // The dialog stays open and explains why
            } else {
                addToast(`Não foi possível excluir "${selectedCard?.title}". Tente novamente.`, "error");
            }
        }
    }

    async function handleAddOrEdit(recalculatedExpenses: number) {
        setSelectedCard(undefined);
        setAddOrEditModalOpen(false);
        queryClient.refetchQueries({ queryKey: cardsQuery().queryKey });
        queryClient.invalidateQueries({ queryKey: planQuery().queryKey }); // Cards count toward the plan limit

        // Invoice dates moved: refresh Despesas, Dashboard and Recorrências in every month.
        if (recalculatedExpenses > 0) await invalidateAfterRecurrenceChange();
    }

    function openNew() {
        setSelectedCard(undefined);
        setAddOrEditModalOpen(true);
    }

    return (
        <>
            {addOrEditModalOpen ?
                <AddOrEditCardModal
                    onClose={() => {
                        setAddOrEditModalOpen(false);
                        setSelectedCard(undefined);
                    }}
                    onSuccess={handleAddOrEdit}
                    data={selectedCard}
                />
                : null}

            {deleteModalOpen && selectedCard ?
                <DeleteModal
                    title="Excluir cartão?"
                    description={`${cardLabel(selectedCard)}. Só é possível excluir cartões sem despesas ou recorrências no crédito.`}
                    onDelete={deleteSelectedCard}
                    onClose={closeDeleteModal}
                    error={deleteInUse ? {
                        title: "Este cartão ainda está em uso",
                        description: "Há despesas ou recorrências no crédito com ele. Troque o cartão delas antes de excluir."
                    } : undefined}
                />
                : null}

            <div className="flex flex-col items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Cartões
                        </span>
                        <span className="text-sm/6 text-neutral-600">
                            {`Faturas que vencem em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}.`}
                        </span>
                    </div>

                    {/* Outline: the sidebar "Adicionar despesa" is the one filled button. Not shown when empty (the empty state has it). */}
                    {cards?.length ?
                        <div className="flex flex-col gap-1.5 w-full md:w-max md:max-w-xs md:items-end md:text-right">
                            <div className="w-full md:w-max">
                                <Button variant="outline" onClick={openNew} disabled={atCardLimit} describedBy={atCardLimit ? limitNoteId : undefined}>
                                    <Plus size={16} strokeWidth={3} />
                                    Novo cartão
                                </Button>
                            </div>
                            {cardLimitState === "at" ?
                                <PlanLimitNote id={limitNoteId}>{`A família já usou os ${cardLimit} cartões do plano Grátis.`}</PlanLimitNote>
                                : cardLimitState === "above" ?
                                    <PlanLimitNote id={limitNoteId}>{`A família tem ${cards.length} cartões e o plano Grátis permite ${cardLimit}. Os cartões continuam funcionando.`}</PlanLimitNote>
                                    : null}
                        </div>
                        : null}
                </div>

                {cards?.length === 0 ?
                    <div className="w-full">
                        <EmptyState
                            icon={<CreditCard size={24} />}
                            title="Nenhum cartão cadastrado"
                            description="Cadastre um cartão para registrar compras no crédito."
                            actions={
                                <div className="w-max">
                                    <Button variant="primary" onClick={openNew}>
                                        <Plus size={16} strokeWidth={3} />
                                        Cadastrar cartão
                                    </Button>
                                </div>
                            }
                        />
                    </div>
                    : null}

                {expensesFailed ?
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 w-full mb-4 px-4 py-3 rounded-2xl bg-orange-50 border-1 border-orange-200 text-sm text-orange-700">
                        <span className="flex items-center gap-2">
                            <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
                            Não foi possível carregar os valores das faturas. Seus dados estão salvos.
                        </span>
                        <button type="button" className="flex items-center gap-1.5 font-[600] cursor-pointer hover:underline disabled:opacity-50" disabled={queries[0].isFetching} onClick={() => queries[0].refetch()}>
                            <RefreshCw size={14} aria-hidden="true" />
                            {queries[0].isFetching ? "Carregando..." : "Tentar novamente"}
                        </button>
                    </div>
                    : null}

                {/* Phones: 1 column. From md: as many 300px+ tiles per row as fit (3 at 1440px). */}
                <div className="grid grid-cols-1 md:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4 md:gap-6 w-full">
                    {
                        cards?.map(card => {
                            const invoice = invoiceOf(card);

                            return (
                                <div key={`card-div-${card.id}`}>
                                    <CardSkeleton padding={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                                        <div className="flex flex-col h-full">
                                            {/* Who */}
                                            <div className="flex justify-between items-start gap-2 pt-4 pl-6 pr-3">
                                                <div className="flex items-start gap-3 min-w-0">
                                                    <CardIcon color={card.color} />
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="text-base font-[600] break-words">{card.title}</span>
                                                        <span className="text-[13px] text-neutral-600 tabular-nums">
                                                            {card.lastFourDigits ? `•••• ${card.lastFourDigits}` : "Sem final cadastrado"}
                                                        </span>
                                                    </div>
                                                </div>

                                                <DropdownMenu label={`Mais opções para ${card.title}`} items={[
                                                    { label: "Editar", icon: <Edit size={16} />, onSelect: () => { setSelectedCard(card); setAddOrEditModalOpen(true); } },
                                                    { label: "Conferir fatura", icon: <FileSearch size={16} />, onSelect: () => navigate(`/cards/${card.id}/invoice-check`) },
                                                    "separator",
                                                    { label: "Excluir", icon: <Trash size={16} />, destructive: true, onSelect: () => { setSelectedCard(card); setDeleteInUse(false); setDeleteModalOpen(true); } }
                                                ]} />
                                            </div>

                                            {/* How much */}
                                            <div className="flex flex-col gap-1 flex-1 px-6 pt-4 pb-4">
                                                <span className="text-xs text-neutral-600">{`Fatura de ${monthName}`}</span>
                                                {expensesFailed ?
                                                    <>
                                                        <span className="font-[600] text-3xl text-neutral-400" aria-hidden="true">—</span>
                                                        <span className="text-xs text-neutral-600">Valor indisponível</span>
                                                    </>
                                                    : isLoadingExpenses ?
                                                        <>
                                                            <LoadingSkeleton className="h-9 w-36 rounded-lg" />
                                                            <LoadingSkeleton className="h-3 w-20 rounded-lg mt-1" />
                                                        </>
                                                        :
                                                        <>
                                                            <span className="font-[600] text-3xl whitespace-nowrap tabular-nums">{formatMoney(String(invoice.totalCents))}</span>
                                                            <span className="text-xs text-neutral-600">
                                                                {invoice.count === 0 ? "Nenhuma compra nesta fatura" : `${invoice.count} ${invoice.count === 1 ? "compra" : "compras"}`}
                                                            </span>
                                                        </>
                                                }
                                            </div>

                                            {/* When */}
                                            <div className="flex items-center gap-2 px-6 py-3 border-t-1 border-slate-200 text-[13px] text-neutral-600">
                                                <CalendarDays size={14} className="shrink-0" aria-hidden="true" />
                                                <span>{invoiceDatesText(card, year, monthIndex)}</span>
                                            </div>
                                        </div>
                                    </CardSkeleton>
                                </div>
                            );
                        })
                    }
                </div>
            </div>
        </>
    );
}

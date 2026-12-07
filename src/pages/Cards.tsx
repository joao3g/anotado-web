import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useLoaderData, useNavigate } from "react-router";
import { isAxiosError } from 'axios';
import { DropdownMenu } from '../components/DropdownMenu';
import { Button } from '../components/Button';
import { CreditCard, Edit, FileSearch, Plus, Trash } from 'lucide-react';
import DeleteModal from '../components/modals/DeleteConfirmModal';
import { useToast } from '../hooks/useToast';
import { amountToCents, formatMoney } from '../utils';
import { CardSkeleton } from '../components/CardSkeleton';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useDate } from '../hooks/useDate';
import type { Card } from '../api/types/card';
import { AddOrEditCardModal } from '../components/modals/AddOrEditCardModal';
import { deleteCard } from '../api/services/card.service';
import { cardsQuery } from '../queries/cards';
import { CardIcon } from '../components/Icon';
import { queryClient } from '../Routes';
import { expensesByMonthQuery } from '../queries/expenses';
import { invalidateAfterRecurrenceChange } from '../queries/recurrences';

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

    const isLoadingExpenses = queries[0].isPending;
    // Failed: the totals are unknown. Showing R$ 0,00 would be a wrong number.
    const expensesFailed = queries[0].isError;

    // Invoice of the selected month: expenses are already filtered by dueDate (the invoice date) on the backend.
    // Summed in integer cents, so no float rounding.
    function invoiceOf(card: Card) {
        const cardExpenses = expenses?.filter(expense => expense.card?.id === card.id) ?? [];

        return {
            count: cardExpenses.length,
            totalCents: cardExpenses.reduce((acc, expense) => acc + amountToCents(expense.amount), 0)
        };
    }

    async function deleteSelectedCard() {
        try {
            if (selectedCard) await deleteCard(selectedCard.id);

            addToast(`Cartão "${selectedCard?.title}" excluído!`, "info");

            queryClient.setQueryData(cardsQuery().queryKey, (oldValue: Card[]) =>
                oldValue.filter(card => card.id !== selectedCard?.id));

            setSelectedCard(undefined);
            setDeleteModalOpen(false);
        } catch (error) {
            // 409: the card still has expenses or recurrences.
            if (isAxiosError(error) && error.response?.status === 409) {
                addToast(`O cartão "${selectedCard?.title}" possui despesas e não pode ser excluído.`, "error");
            } else {
                addToast(`Falha ao excluir "${selectedCard?.title}"!`, "error");
            }
            setDeleteModalOpen(false);
        }
    }

    async function handleAddOrEdit(recalculatedExpenses: number) {
        setSelectedCard(undefined);
        setAddOrEditModalOpen(false);
        queryClient.refetchQueries({ queryKey: cardsQuery().queryKey });

        // Invoice dates moved: refresh Despesas, Dashboard and Recorrências in every month.
        if (recalculatedExpenses > 0) await invalidateAfterRecurrenceChange();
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

            {deleteModalOpen ?
                <DeleteModal
                    title={`Excluir o cartão "${selectedCard?.title}"?`}
                    description="Só é possível excluir cartões sem despesas ou recorrências vinculadas."
                    onDelete={deleteSelectedCard}
                    onClose={() => setDeleteModalOpen(false)}
                />
                : null}

            <div className="flex flex-col grid-cols-3 items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Cartões
                        </span>
                        <span className="text-sm/6 text-neutral-600">
                            Fatura de cada cartão no mês de {currentDate.toLocaleDateString("pt-BR", { month: "long" })}.
                        </span>
                    </div>

                    <div className="w-full md:w-max">
                        <Button
                            variant="primary"
                            onClick={() => setAddOrEditModalOpen(true)}
                        >
                            <div className="flex items-center gap-2">
                                <Plus size={16} strokeWidth={3} />
                                Adicionar cartão
                            </div>
                        </Button>
                    </div>
                </div>

                {cards?.length === 0 ?
                    <div className="w-full">
                        <EmptyState
                            icon={<CreditCard size={24} />}
                            title="Nenhum cartão cadastrado"
                            description="Cadastre um cartão para registrar compras no crédito."
                            actions={
                                <div className="w-max">
                                    <Button variant="primary" onClick={() => setAddOrEditModalOpen(true)}>Cadastrar cartão</Button>
                                </div>
                            }
                        />
                    </div>
                    : null}

                {expensesFailed ?
                    <div className="flex flex-wrap items-center justify-between gap-3 w-full mb-4 px-4 py-3 rounded-2xl bg-orange-50 border-1 border-orange-200 text-sm text-orange-700">
                        <span>Não foi possível carregar os valores das faturas deste mês. Seus dados estão salvos.</span>
                        <button type="button" className="font-[600] cursor-pointer hover:underline disabled:opacity-50" disabled={queries[0].isFetching} onClick={() => queries[0].refetch()}>
                            {queries[0].isFetching ? "Carregando..." : "Tentar novamente"}
                        </button>
                    </div>
                    : null}

                <div
                    className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4 md:gap-6 w-full"
                >
                    {
                        cards?.map(card => {
                            const invoice = invoiceOf(card);

                            return (
                                <div key={`card-div-${card.id}`} className="col-span-1">
                                    <CardSkeleton>
                                        <div className="flex justify-between items-center gap-2 mb-6">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <CardIcon color={card.color} />

                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-base font-[600] break-words">
                                                        {card.title}
                                                    </span>
                                                    <span className="text-[11px]/3 text-neutral-600">
                                                        {card.lastFourDigits ? `•••• ${card.lastFourDigits} · ` : null}Fecha dia {card.closingDay} · vence dia {card.dueDay}
                                                    </span>
                                                    {expensesFailed ? <span className="text-[11px]/3 text-neutral-600">— compras</span> : isLoadingExpenses ?
                                                        <LoadingSkeleton className="h-3 w-16 rounded-lg mt-1" />
                                                        :
                                                        <span className="text-[11px]/3 text-neutral-600">
                                                            {invoice.count} {invoice.count === 1 ? "compra" : "compras"}
                                                        </span>
                                                    }
                                                </div>
                                            </div>

                                            <DropdownMenu label={`Mais opções para ${card.title}`} items={[
                                                { label: "Editar", icon: <Edit size={16} />, onSelect: () => { setSelectedCard(card); setAddOrEditModalOpen(true); } },
                                                { label: "Conferir fatura", icon: <FileSearch size={16} />, onSelect: () => navigate(`/cards/${card.id}/invoice-check`) },
                                                "separator",
                                                { label: "Excluir", icon: <Trash size={16} />, destructive: true, onSelect: () => { setSelectedCard(card); setDeleteModalOpen(true); } }
                                            ]} />
                                        </div>

                                        {expensesFailed ? <span className="font-[600] text-2xl text-neutral-400" aria-label="Valor indisponível">—</span> : isLoadingExpenses ?
                                            <LoadingSkeleton className="h-8 w-32 rounded-lg" />
                                            :
                                            <span className="font-[600] text-2xl">{formatMoney(String(invoice.totalCents))}</span>
                                        }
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

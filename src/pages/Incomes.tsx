import type { Income } from '../api/types/income';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DropdownMenu } from '../components/DropdownMenu';
import { Button } from '../components/Button';
import { Edit, Plus, Trash, TrendingUp } from 'lucide-react';
import { AddOrEditIncomeModal } from '../components/modals/AddOrEditIncomeModal';
import DeleteModal from '../components/modals/DeleteConfirmModal';
import { deleteIncome } from '../api/services/income.service';
import { useToast } from '../hooks/useToast';
import { amountToCents, formatMoney } from '../utils';
import { LoadError } from '../components/LoadError';
import { CardSkeleton } from '../components/CardSkeleton';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useDate } from '../hooks/useDate';
import { incomesByMonthQuery } from '../queries/incomes';
import { queryClient } from '../Routes';

// "dezembro de 2026" from the stored date ("2026-12-01T00:00:00.000Z"). UTC: it is UTC midnight, local time would show November.
const incomeMonth = (income: Income) => new Date(income.date).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

const ROW = "flex items-center gap-3 py-3 pl-4 md:pl-6 pr-2 md:pr-3 border-b-1 border-slate-200";

export default function Main() {
    const { addToast } = useToast();

    const { currentDate } = useDate();
    const [selectedIncome, setSelectedIncome] = useState<Income>();

    const [addOrEditModalOpen, setAddOrEditModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);

    const query = useQuery(incomesByMonthQuery(currentDate));

    const incomes = query.data;
    const monthName = currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    // Integer cents: no float rounding in the total.
    const incomesTotalCents = query.data?.reduce((acc, income) => acc + amountToCents(income.amount), 0) ?? 0;

    async function deleteSelectedIncome() {
        try {
            if (selectedIncome) await deleteIncome(selectedIncome.id);

            addToast(`Entrada "${selectedIncome?.title}" excluída!`, "info");

            queryClient.setQueryData(incomesByMonthQuery(currentDate).queryKey, (oldValue: Income[]) =>
                    oldValue.filter(income => income.id !== selectedIncome?.id));
            queryClient.invalidateQueries({ queryKey: ['carryover'] }); // What was left over into later months changed

            setSelectedIncome(undefined);
            setDeleteModalOpen(false);
        } catch {
            addToast(`Falha ao excluir "${selectedIncome?.title}"!`, "error");
        }
    }

    function handleAddOrEdit() {
        setSelectedIncome(undefined);
        setAddOrEditModalOpen(false);
        queryClient.refetchQueries({ queryKey: [incomesByMonthQuery(currentDate).queryKey[0]] });
        queryClient.invalidateQueries({ queryKey: ['carryover'] });
    }

    return (
        <>
            {addOrEditModalOpen ?
                <AddOrEditIncomeModal
                    onClose={() => {
                        setAddOrEditModalOpen(false);
                        setSelectedIncome(undefined);
                    }}
                    onSuccess={handleAddOrEdit}
                    data={selectedIncome}
                />
                : null}

            {deleteModalOpen ?
                <DeleteModal
                    title={`Excluir a entrada "${selectedIncome?.title}"?`}
                    description={selectedIncome ? `${formatMoney(String(amountToCents(selectedIncome.amount)))} sai das entradas de ${incomeMonth(selectedIncome)} e o saldo do mês muda. Essa ação não pode ser desfeita.` : ""}
                    onDelete={deleteSelectedIncome}
                    onClose={() => { setDeleteModalOpen(false); setSelectedIncome(undefined); }}
                />
                : null}

            <div className="flex flex-col items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full max-w-3xl self-start">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Entradas
                        </span>
                        {query.isPending ?
                            <LoadingSkeleton className="h-4 w-64 rounded-lg my-1" />
                            : query.isError ? null :
                            <span className="text-sm/6 text-neutral-600">
                                {`${incomes?.length} ${incomes?.length === 1 ? "entrada" : "entradas"} em ${monthName} · ${formatMoney(String(incomesTotalCents))}`}
                            </span>
                        }
                    </div>

                    {/* Not while the list failed (only "Tentar novamente") or is empty (the empty card has this button). */}
                    {query.isError || (query.isSuccess && !incomes?.length) ? null :
                        <div className="w-full md:w-max">
                            <Button variant="primary" onClick={() => setAddOrEditModalOpen(true)}>
                                <Plus size={16} strokeWidth={3} />
                                Adicionar entrada
                            </Button>
                        </div>}
                </div>

                {/* One list in one card (easier to compare than a grid of tall cards), as wide as a reading column. */}
                <div className="w-full max-w-3xl self-start">
                    {query.isPending ?
                        <CardSkeleton padding={{ left: 0, right: 0, top: 0, bottom: 0 }}>
                            {[0, 1, 2].map(index => (
                                <div key={`income-skeleton-${index}`} className={ROW}>
                                    <div className="flex flex-col gap-2 flex-1">
                                        <LoadingSkeleton className="h-4 w-40 rounded-lg" />
                                        <LoadingSkeleton className="h-3 w-28 rounded-lg" />
                                    </div>
                                    <LoadingSkeleton className="h-4 w-24 rounded-lg" />
                                    <div className="size-11" />
                                </div>
                            ))}
                        </CardSkeleton>
                        :
                        query.isError ?
                            <LoadError title="Não foi possível carregar suas entradas" retrying={query.isFetching} onRetry={() => query.refetch()} />
                        :
                        incomes?.length ?
                            <CardSkeleton padding={{ left: 0, right: 0, top: 0, bottom: 0 }}>
                                <ul>
                                    {incomes.map(income => (
                                        <li key={income.id} className={ROW}>
                                            <div className="flex flex-col flex-1 min-w-0">
                                                <span className="text-base font-[600] break-words">{income.title}</span>
                                                {/* Who in the family added it */}
                                                <span className="text-xs text-neutral-600 break-words">{`Adicionada por ${income.user.name}`}</span>
                                            </div>
                                            <span className="text-green-700 font-[600] text-base whitespace-nowrap tabular-nums">
                                                +{formatMoney(String(amountToCents(income.amount)))}
                                            </span>
                                            <DropdownMenu label={`Mais opções para ${income.title}`} items={[
                                                { label: "Editar", icon: <Edit size={16} />, onSelect: () => { setSelectedIncome(income); setAddOrEditModalOpen(true); } },
                                                "separator",
                                                { label: "Excluir", icon: <Trash size={16} />, destructive: true, onSelect: () => { setSelectedIncome(income); setDeleteModalOpen(true); } }
                                            ]} />
                                        </li>
                                    ))}
                                    {/* Same cents value as the subtitle, aligned with the amounts */}
                                    <li className="flex items-center gap-3 py-3 pl-4 md:pl-6 pr-2 md:pr-3 bg-neutral-100/60 rounded-b-2xl">
                                        <span className="flex-1 text-sm font-[600] text-ink">{`Total de ${currentDate.toLocaleDateString("pt-BR", { month: "long" })}`}</span>
                                        <span className="text-green-700 font-[700] text-base whitespace-nowrap tabular-nums">+{formatMoney(String(incomesTotalCents))}</span>
                                        <div className="size-11 shrink-0" />
                                    </li>
                                </ul>
                            </CardSkeleton>
                            :
                            <EmptyState
                                icon={<TrendingUp size={24} />}
                                title={`Nenhuma entrada em ${monthName}`}
                                description="Adicione uma entrada ou troque o mês no topo."
                                actions={
                                    <div className="w-max">
                                        <Button variant="primary" onClick={() => setAddOrEditModalOpen(true)}>
                                            <Plus size={16} strokeWidth={3} />
                                            Adicionar entrada
                                        </Button>
                                    </div>
                                }
                            />
                    }
                </div>
            </div>
        </>
    );
}

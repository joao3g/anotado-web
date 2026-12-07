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

export default function Main() {
    const { addToast } = useToast();

    const { currentDate } = useDate();
    const [selectedIncome, setSelectedIncome] = useState<Income>();

    const [addOrEditModalOpen, setAddOrEditModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);

    const query = useQuery(incomesByMonthQuery(currentDate));

    const incomes = query.data;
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
                    description="Essa entrada será permanentemente removida e seus dashboards serão atualizados imediatamente. Essa ação não pode ser desfeita."
                    onDelete={deleteSelectedIncome}
                    onClose={() => setDeleteModalOpen(false)}
                />
                : null}

            <div className="flex flex-col grid-cols-3 items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Entradas
                        </span>
                        {query.isPending ?
                            <LoadingSkeleton className="h-4 w-64 rounded-lg my-1" />
                            : query.isError ? null :
                            <span className="text-sm/6 text-neutral-600">
                                {`${incomes?.length} ${incomes?.length === 1 ? "entrada" : "entradas"} neste mês · ${formatMoney(String(incomesTotalCents))}`}
                            </span>
                        }
                    </div>

                    <div className="w-full md:w-max">
                        <Button
                            variant="primary"
                            onClick={() => setAddOrEditModalOpen(true)}
                        >
                            <div className="flex items-center gap-2">
                                <Plus size={16} strokeWidth={3} />
                                Adicionar entrada
                            </div>
                        </Button>
                    </div>
                </div>
                <div
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 md:gap-6 w-full"
                >

                    {query.isPending ?
                        [0, 1, 2].map(index =>
                            <div key={`income-skeleton-${index}`} className="lg:col-span-2">
                                <CardSkeleton>
                                    <div className="flex justify-between items-center">
                                        <LoadingSkeleton className="size-10 rounded-full" />
                                        <LoadingSkeleton className="size-8 rounded-full" />
                                    </div>

                                    <div className="flex flex-col justify-between items-start mt-4 mb-4">
                                        <LoadingSkeleton className="h-5 w-32 rounded-lg" />
                                    </div>

                                    <LoadingSkeleton className="h-8 w-40 rounded-lg" />
                                </CardSkeleton>
                            </div>
                        )
                        :
                        query.isError ?
                            <div className="col-span-full">
                                <LoadError title="Não foi possível carregar suas entradas" retrying={query.isFetching} onRetry={() => query.refetch()} />
                            </div>
                        :
                        incomes?.length ?
                            incomes.map((income, index) =>
                                <div key={`income-div-${index}`} className="lg:col-span-2">
                                    <CardSkeleton>
                                        <div className="flex justify-between items-center">
                                            <div className="bg-green-100 size-10 rounded-full flex justify-center items-center">
                                                <TrendingUp size={20} className="text-green-900" />
                                            </div>

                                            {/* {renderBadge(Number(data.expensesTotal[3]._sum.amount), Number(data.expensesTotal[2]._sum.amount), true)} */}

                                            <DropdownMenu label={`Mais opções para ${income.title}`} items={[
                                                { label: "Editar", icon: <Edit size={16} />, onSelect: () => { setSelectedIncome(income); setAddOrEditModalOpen(true); } },
                                                "separator",
                                                { label: "Excluir", icon: <Trash size={16} />, destructive: true, onSelect: () => { setSelectedIncome(income); setDeleteModalOpen(true); } }
                                            ]} />
                                        </div>

                                        <div className="flex flex-col justify-between items-start mt-4 mb-4">
                                            <span className="text-base font-[600] break-words">{income.title}</span>
                                        </div>

                                        <span className="text-green-700 font-[600] text-2xl whitespace-nowrap">+{formatMoney(String(amountToCents(income.amount)))}</span>
                                    </CardSkeleton>
                                </div>
                            )
                            :
                            <div className="col-span-full">
                                <EmptyState
                                    icon={<TrendingUp size={24} />}
                                    title={`Nenhuma entrada em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`}
                                    description="Adicione uma entrada ou troque o mês no topo."
                                    actions={
                                        <div className="w-max">
                                            <Button variant="primary" onClick={() => setAddOrEditModalOpen(true)}>Adicionar entrada</Button>
                                        </div>
                                    }
                                />
                            </div>
                    }
                </div>
            </div>
        </>
    );
}

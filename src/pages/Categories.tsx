import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useLoaderData } from "react-router";
import { MoreOptionButton } from '../components/Input';
import { Button } from '../components/Button';
import { Edit, Plus, Trash } from 'lucide-react';
import DeleteModal from '../components/modals/DeleteConfirmModal';
import { useToast } from '../hooks/useToast';
import { amountToCents, formatMoney, getOptionsPopupPosition } from '../utils';
import { CardSkeleton } from '../components/CardSkeleton';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useDate } from '../hooks/useDate';
import type { Category } from '../api/types/category';
import { AddOrEditCategoryModal } from '../components/modals/AddOrEditCategoryModal';
import { deleteCategory } from '../api/services/category.service';
import { CategoryIcon } from '../components/Icon';
import { categoriesQuery } from '../queries/categories';
import { queryClient } from '../Routes';
import { expensesByMonthQuery } from '../queries/expenses';
import { invalidateAfterRecurrenceChange } from '../queries/recurrences';

export default function Main() {
    const data = useLoaderData<{
        categories: Category[]
    }>();

    const { addToast } = useToast();

    const { currentDate } = useDate();
    const [selectedCategory, setSelectedCategory] = useState<Category>();

    const [addOrEditModalOpen, setAddOrEditModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [showMoreOptionsModal, setShowMoreOptionsModal] = useState(false);
    const [moreOptionsModalCoordinates, setMoreOptionsModalCoordinates] = useState([0, 0]);

    const queries = useQueries({
        queries: [
            expensesByMonthQuery(currentDate),
            {
                ...categoriesQuery(),
                initialData: data.categories
            }
        ]
    });

    const expenses = queries[0].data;
    const categories = queries[1].data;

    const isLoadingExpenses = queries[0].isPending;
    // Failed: the totals are unknown. Showing R$ 0,00 would be a wrong number.
    const expensesFailed = queries[0].isError;

    // Integer cents, like every other total. Shown only when the month has some (never while loading or failed).
    const uncategorizedExpenses = expensesFailed ? [] : expenses?.filter(expense => !expense.category) ?? [];
    const uncategorized = {
        count: uncategorizedExpenses.length,
        totalCents: uncategorizedExpenses.reduce((acc, expense) => acc + amountToCents(expense.amount), 0)
    };

    async function deleteSelectedCategory() {
        try {
            if (selectedCategory) await deleteCategory(selectedCategory.id);

            addToast(`Categoria "${selectedCategory?.title}" excluída!`, "info");

            queryClient.setQueryData(categoriesQuery().queryKey, (oldValue: Category[]) =>
                oldValue.filter(category => category.id !== selectedCategory?.id));

            setSelectedCategory(undefined);
            setDeleteModalOpen(false);

            // The database removed the category from its expenses and recurrences:
            // refetch them so every screen shows "Sem categoria" right away.
            await invalidateAfterRecurrenceChange();
        } catch {
            addToast(`Falha ao excluir "${selectedCategory?.title}"!`, "error");
        }
    }

    function handleAddOrEdit() {
        setSelectedCategory(undefined);
        setAddOrEditModalOpen(false);
        queryClient.refetchQueries({ queryKey: categoriesQuery().queryKey });
    }

    function handleMoreOptionsButton(e: React.MouseEvent, category: Category) {
        const [calcX, calcY] = getOptionsPopupPosition(e);

        setSelectedCategory(category);
        setMoreOptionsModalCoordinates([calcX, calcY]);
        setShowMoreOptionsModal(true);
    }

    return (
        <>
            {showMoreOptionsModal ?
                <>
                    <div
                        className={`fixed inset-0 z-999 bg-slate-900/2`}
                        onClick={() => {
                            setSelectedCategory(undefined);
                            setShowMoreOptionsModal(false);
                        }}
                    />

                    <div
                        className={`fixed flex flex-col rounded-3xl w-40 bg-white z-999 border-1 border-slate-200 shadow-lg`}
                        style={{ left: moreOptionsModalCoordinates[0], top: moreOptionsModalCoordinates[1] }}
                    >
                        <button
                            className="flex items-center gap-2 border-b-1 px-4 py-2 border-slate-200 rounded-t-3xl hover:bg-slate-200/30 hover:cursor-pointer"
                            onClick={() => {
                                setAddOrEditModalOpen(true);
                                setShowMoreOptionsModal(false);
                            }}
                        >
                            <Edit size={16} />
                            Editar
                        </button>

                        <button
                            className="flex items-center gap-2 text-red-600 px-4 py-2 rounded-b-3xl hover:bg-slate-200/30 hover:cursor-pointer"
                            onClick={() => {
                                setDeleteModalOpen(true);
                                setShowMoreOptionsModal(false);
                            }}
                        >
                            <Trash size={16} />
                            Deletar
                        </button>
                    </div>
                </>
                : null}

            {addOrEditModalOpen ?
                <AddOrEditCategoryModal
                    onClose={() => {
                        setAddOrEditModalOpen(false);
                        setSelectedCategory(undefined);
                    }}
                    onSuccess={handleAddOrEdit}
                    data={selectedCategory}
                />
                : null}

            {deleteModalOpen ?
                <DeleteModal
                    title={`Deletar a categoria "${selectedCategory?.title}"?`}
                    description="Essa categoria será removida da sua lista. Transações existentes relacionadas com essa categoria serão mantidas e marcadas como descategorizadas."
                    onDelete={deleteSelectedCategory}
                    onClose={() => setDeleteModalOpen(false)}
                />
                : null}

            <div className="flex flex-col grid-cols-3 items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Categorias
                        </span>
                        <span className="text-sm/6 text-neutral-600">
                            Distribuição das despesas por categorias no mês de {currentDate.toLocaleDateString("pt-BR", { month: "long" })}.
                        </span>
                    </div>

                    <div className="w-full md:w-max">
                        <Button
                            variant="primary"
                            onClick={() => setAddOrEditModalOpen(true)}
                        >
                            <div className="flex items-center gap-2">
                                <Plus size={16} strokeWidth={3} />
                                Adicionar categoria
                            </div>
                        </Button>
                    </div>
                </div>
                {expensesFailed ?
                    <div className="flex flex-wrap items-center justify-between gap-3 w-full mb-4 px-4 py-3 rounded-2xl bg-orange-50 border-1 border-orange-200 text-sm text-orange-700">
                        <span>Não foi possível carregar os valores das categorias deste mês. Seus dados estão salvos.</span>
                        <button type="button" className="font-[600] cursor-pointer hover:underline disabled:opacity-50" disabled={queries[0].isFetching} onClick={() => queries[0].refetch()}>
                            {queries[0].isFetching ? "Carregando..." : "Tentar novamente"}
                        </button>
                    </div>
                    : null}

                <div
                    className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6 w-full"
                >

                    {
                        categories?.map((category, index) =>
                            <div key={`category-div-${index}`} className="col-span-1">
                                <CardSkeleton>
                                    <div className="flex justify-between items-center gap-2 mb-6">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <CategoryIcon color={category.color} />

                                            <div className="flex flex-col min-w-0">
                                                <span className="text-base font-[600] break-words">
                                                    {category.title}
                                                </span>
                                                {expensesFailed ? <span className="text-[11px]/3 text-neutral-600">— despesas</span> : isLoadingExpenses ?
                                                    <LoadingSkeleton className="h-3 w-16 rounded-lg mt-1" />
                                                    :
                                                    <span className="text-[11px]/2 text-neutral-600">
                                                        {(() => {
                                                            const count = expenses?.filter(expense => expense.category?.id === category.id).length ?? 0;
                                                            return `${count} ${count === 1 ? "despesa" : "despesas"}`;
                                                        })()}
                                                    </span>
                                                }
                                            </div>
                                        </div>

                                        {/* {renderBadge(Number(data.expensesTotal[3]._sum.amount), Number(data.expensesTotal[2]._sum.amount), true)} */}

                                        <MoreOptionButton label={`Mais opções para ${category.title}`} onClick={(e) => handleMoreOptionsButton(e, category)} />
                                    </div>

                                    {expensesFailed ? <span className="font-[600] text-2xl text-neutral-400" aria-label="Valor indisponível">—</span> : isLoadingExpenses ?
                                        <LoadingSkeleton className="h-8 w-32 rounded-lg" />
                                        :
                                        <span className="font-[600] text-2xl">{
                                            // Integer cents: no float rounding in the total.
                                            formatMoney(String(expenses?.reduce((acc, expense) => {
                                                if (expense.category?.id === category.id) return acc + amountToCents(expense.amount);
                                                return acc;
                                            }, 0) ?? 0))
                                        }</span>
                                    }
                                </CardSkeleton>
                            </div>
                        )
                    }

                    {/* Expenses without a category: left out before, so this page's total disagreed with the Dashboard.
                        Read-only (no menu): it is not a category that can be edited or deleted. */}
                    {uncategorized.count > 0 ?
                        <div className="col-span-1">
                            <CardSkeleton>
                                <div className="flex items-center gap-2 mb-6 min-h-11">
                                    <CategoryIcon color="A3A3A3" />
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-base font-[600] break-words">Sem categoria</span>
                                        <span className="text-[11px]/2 text-neutral-600">
                                            {uncategorized.count} {uncategorized.count === 1 ? "despesa" : "despesas"}
                                        </span>
                                    </div>
                                </div>
                                <span className="font-[600] text-2xl">{formatMoney(String(uncategorized.totalCents))}</span>
                            </CardSkeleton>
                        </div>
                        : null}
                </div>
            </div>
        </>
    );
}
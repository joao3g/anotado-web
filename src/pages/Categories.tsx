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

// Map key for expenses without a category. Not a real id, so it can't clash with one.
const UNCATEGORIZED = "uncategorized";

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

    // Each category's count and total, worked out once in integer cents (never by adding Number(amount)).
    // Expenses without a category go to "Sem categoria", so the page adds up to the same total as the Dashboard.
    const totals = new Map<string, { count: number, cents: number }>();
    for (const expense of expensesFailed ? [] : expenses ?? []) {
        const key = expense.category?.id ?? UNCATEGORIZED;
        const current = totals.get(key) ?? { count: 0, cents: 0 };
        totals.set(key, { count: current.count + 1, cents: current.cents + amountToCents(expense.amount) });
    }
    const totalOf = (key: string) => totals.get(key) ?? { count: 0, cents: 0 };
    const monthTotalCents = [...totals.values()].reduce((acc, total) => acc + total.cents, 0);
    const uncategorized = totalOf(UNCATEGORIZED);

    // Biggest spend first. While loading or failed the amounts are unknown: keep the saved order so rows don't jump.
    const valuesKnown = !isLoadingExpenses && !expensesFailed;
    const sortedCategories = valuesKnown
        ? [...(categories ?? [])].sort((a, b) => totalOf(b.id).cents - totalOf(a.id).cents)
        : categories ?? [];

    // "3 despesas · 26,8%". The % is display-only (rounded to 1 decimal; the rows may not add up to exactly 100%).
    function metaLine(key: string) {
        if (expensesFailed) return "— despesas";
        const { count, cents } = totalOf(key);
        const percent = Math.round(cents * 1000 / monthTotalCents) / 10;
        // Spending that rounds to 0 must not read as "0%".
        const share = monthTotalCents <= 0 ? "" : ` · ${cents > 0 && percent === 0 ? "< 0,1" : percent.toLocaleString("pt-BR")}%`;
        return `${count} ${count === 1 ? "despesa" : "despesas"}${share}`;
    }

    // Rendered twice per row: under the name on phones, on the right from sm up (the other copy is display:none,
    // so screen readers read it once). On a 360px phone a right column squeezed long names to one word per line.
    function amountCell(key: string, className: string) {
        if (expensesFailed) return <span className={`${className} shrink-0 font-[600] text-base md:text-lg text-neutral-400`} aria-label="Valor indisponível">—</span>;
        if (isLoadingExpenses) return <LoadingSkeleton className={`${className} h-5 w-24 rounded-lg shrink-0`} />;
        return <span className={`${className} shrink-0 whitespace-nowrap tabular-nums font-[600] text-base md:text-lg`}>{formatMoney(String(totalOf(key).cents))}</span>;
    }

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

                {/* One ranked list on every screen size: the page compares where the month's money went,
                    and the content area is too narrow for tiles (names broke mid-word). */}
                {sortedCategories.length > 0 || uncategorized.count > 0 ?
                    <div className="w-full">
                        <CardSkeleton padding={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                            <ul>
                                {sortedCategories.map(category =>
                                    <li key={category.id} className="flex items-center gap-3 px-4 md:px-6 py-3 min-h-16 border-b border-slate-200 last:border-b-0">
                                        <CategoryIcon color={category.color} />
                                        <div className="flex flex-col flex-1 min-w-0">
                                            <span className="font-[600] break-words">{category.title}</span>
                                            {isLoadingExpenses ? <LoadingSkeleton className="h-3 w-24 rounded-lg mt-1" /> :
                                                <span className="text-xs text-neutral-600">{metaLine(category.id)}</span>}
                                            {amountCell(category.id, "sm:hidden mt-1")}
                                        </div>
                                        {amountCell(category.id, "hidden sm:block")}
                                        <MoreOptionButton label={`Mais opções para ${category.title}`} onClick={(e) => handleMoreOptionsButton(e, category)} />
                                    </li>
                                )}

                                {/* Expenses without a category (or whose category was deleted). Read-only: not a real category,
                                    so no menu; the empty space keeps its amount in line with the others. Always last. */}
                                {valuesKnown && uncategorized.count > 0 ?
                                    <li className="flex items-center gap-3 px-4 md:px-6 py-3 min-h-16">
                                        <CategoryIcon color="A3A3A3" />
                                        <div className="flex flex-col flex-1 min-w-0">
                                            <span className="font-[600] break-words">Sem categoria</span>
                                            <span className="text-xs text-neutral-600">{metaLine(UNCATEGORIZED)}</span>
                                            {amountCell(UNCATEGORIZED, "sm:hidden mt-1")}
                                        </div>
                                        {amountCell(UNCATEGORIZED, "hidden sm:block")}
                                        <div className="w-11 shrink-0" aria-hidden="true" />
                                    </li>
                                    : null}
                            </ul>
                        </CardSkeleton>
                    </div>
                    : null}
            </div>
        </>
    );
}
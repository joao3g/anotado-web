import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useLoaderData } from "react-router";
import { DropdownMenu } from '../components/DropdownMenu';
import { Button } from '../components/Button';
import { Edit, Plus, RefreshCw, Tag, Trash, TriangleAlert } from 'lucide-react';
import DeleteModal from '../components/modals/DeleteConfirmModal';
import { useToast } from '../hooks/useToast';
import { amountToCents, formatMoney, UNCATEGORIZED_COLOR, UNCATEGORIZED_TITLE } from '../utils';
import { EmptyState } from '../components/EmptyState';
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
    // No categories and nothing uncategorized: only the empty state (with its own button) shows.
    const isEmpty = categories?.length === 0 && uncategorized.count === 0;
    const expenseCount = [...totals.values()].reduce((acc, total) => acc + total.count, 0);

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

    // Thin bar in the category color, as long as its share of the month. Decoration: the % is in the text.
    function shareBar(key: string, color: string) {
        if (!valuesKnown) return null;
        const { cents } = totalOf(key);
        const width = monthTotalCents > 0 ? cents * 100 / monthTotalCents : 0;
        return (
            <div className="h-1.5 w-full max-w-48 mt-1.5 rounded-full bg-neutral-100 overflow-hidden" aria-hidden="true">
                {/* min 2px: a tiny share stays visible; none at all for R$ 0,00 */}
                {cents > 0 ? <div className="h-full rounded-full" style={{ width: `${width}%`, minWidth: 2, backgroundColor: `#${color}` }} /> : null}
            </div>
        );
    }

    // Rendered twice per row: under the name on phones, on the right from sm up (the other copy is display:none,
    // so screen readers read it once). On a 360px phone a right column squeezed long names to one word per line.
    function amountCell(key: string, className: string) {
        if (expensesFailed) return <span className={`${className} shrink-0 font-[600] text-base md:text-lg text-neutral-400`} aria-label="Valor indisponível">—</span>;
        if (isLoadingExpenses) return <LoadingSkeleton className={`${className} h-5 w-24 rounded-lg shrink-0`} />;
        const cents = totalOf(key).cents;
        // R$ 0,00 is real here (no spending), but muted so the categories that matter stand out.
        return <span className={`${className} shrink-0 whitespace-nowrap tabular-nums font-[600] text-base md:text-lg ${cents === 0 ? "text-neutral-400" : ""}`}>{formatMoney(String(cents))}</span>;
    }

    async function deleteSelectedCategory() {
        try {
            if (selectedCategory) await deleteCategory(selectedCategory.id);

            addToast(`Categoria "${selectedCategory?.title}" excluída.`, "success");

            queryClient.setQueryData(categoriesQuery().queryKey, (oldValue: Category[]) =>
                oldValue.filter(category => category.id !== selectedCategory?.id));

            setSelectedCategory(undefined);
            setDeleteModalOpen(false);

            // The database removed the category from its expenses and recurrences:
            // refetch them so every screen shows "Sem categoria" right away.
            await invalidateAfterRecurrenceChange();
        } catch {
            addToast(`Não foi possível excluir "${selectedCategory?.title}". Tente novamente.`, "error");
        }
    }

    function openNew() {
        setSelectedCategory(undefined);
        setAddOrEditModalOpen(true);
    }

    function handleAddOrEdit() {
        setSelectedCategory(undefined);
        setAddOrEditModalOpen(false);
        queryClient.refetchQueries({ queryKey: categoriesQuery().queryKey });
    }

    return (
        <>
            {addOrEditModalOpen ?
                <AddOrEditCategoryModal
                    onClose={() => {
                        setAddOrEditModalOpen(false);
                        setSelectedCategory(undefined);
                    }}
                    onSuccess={handleAddOrEdit}
                    data={selectedCategory}
                    categories={categories ?? []}
                />
                : null}

            {deleteModalOpen ?
                <DeleteModal
                    title={`Excluir a categoria “${selectedCategory?.title}”?`}
                    description="As despesas e recorrências com essa categoria ficarão como “Sem categoria”, em todos os meses. Os valores não mudam."
                    onDelete={deleteSelectedCategory}
                    onClose={() => setDeleteModalOpen(false)}
                />
                : null}

            <div className="flex flex-col items-center w-full">
                <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center mb-4 w-full">
                    <div className="flex flex-col">
                        <span className="text-2xl md:text-3xl font-[600]">
                            Categorias
                        </span>
                        <span className="text-sm/6 text-neutral-600">
                            {`Quanto cada categoria somou em ${currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}.`}
                        </span>
                        {/* Same expenses (by due date) as the Dashboard, so the two totals match. */}
                        {isLoadingExpenses ?
                            <LoadingSkeleton className="h-4 w-56 rounded-lg my-0.5" />
                            :
                            <span className="text-sm/6 text-neutral-600">
                                {"Total do mês: "}
                                {expensesFailed ? "—" :
                                    <span className="font-[600] text-ink tabular-nums">{`${formatMoney(String(monthTotalCents))} · ${expenseCount} ${expenseCount === 1 ? "despesa" : "despesas"}`}</span>}
                            </span>
                        }
                    </div>

                    {/* Not on the empty page: the empty state has the only button. */}
                    {!isEmpty ?
                        <div className="w-full md:w-max">
                            <Button variant="primary" onClick={openNew}>
                                <Plus size={16} strokeWidth={3} />
                                Nova categoria
                            </Button>
                        </div>
                        : null}
                </div>

                {expensesFailed ?
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 w-full mb-4 px-4 py-3 rounded-2xl bg-orange-50 border-1 border-orange-200 text-sm text-orange-700">
                        <span className="flex items-center gap-2">
                            <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
                            Não foi possível carregar os valores das categorias. Seus dados estão salvos.
                        </span>
                        <button type="button" className="flex items-center gap-1.5 font-[600] cursor-pointer hover:underline disabled:opacity-50" disabled={queries[0].isFetching} onClick={() => queries[0].refetch()}>
                            <RefreshCw size={14} aria-hidden="true" />
                            {queries[0].isFetching ? "Carregando..." : "Tentar novamente"}
                        </button>
                    </div>
                    : null}

                {isEmpty ?
                    <div className="w-full">
                        <EmptyState
                            icon={<Tag size={24} />}
                            title="Nenhuma categoria ainda"
                            description="Crie categorias como Mercado, Casa ou Lazer para ver para onde vai o dinheiro."
                            actions={
                                <div className="w-max">
                                    <Button variant="primary" onClick={openNew}>
                                        <Plus size={16} strokeWidth={3} />
                                        Criar categoria
                                    </Button>
                                </div>
                            }
                        />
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
                                            {shareBar(category.id, category.color)}
                                            {amountCell(category.id, "sm:hidden mt-1")}
                                        </div>
                                        {amountCell(category.id, "hidden sm:block")}
                                        <DropdownMenu label={`Mais opções para ${category.title}`} items={[
                                                { label: "Editar", icon: <Edit size={16} />, onSelect: () => { setSelectedCategory(category); setAddOrEditModalOpen(true); } },
                                                "separator",
                                                { label: "Excluir", icon: <Trash size={16} />, destructive: true, onSelect: () => { setSelectedCategory(category); setDeleteModalOpen(true); } }
                                            ]} />
                                    </li>
                                )}

                                {/* Expenses without a category (or whose category was deleted). Read-only: not a real category,
                                    so no menu; the empty space keeps its amount in line with the others. Always last. */}
                                {valuesKnown && uncategorized.count > 0 ?
                                    <li className="flex items-center gap-3 px-4 md:px-6 py-3 min-h-16">
                                        <CategoryIcon color={UNCATEGORIZED_COLOR} />
                                        <div className="flex flex-col flex-1 min-w-0">
                                            <span className="font-[600] break-words">{UNCATEGORIZED_TITLE}</span>
                                            <span className="text-xs text-neutral-600">{metaLine(UNCATEGORIZED)}</span>
                                            {shareBar(UNCATEGORIZED, UNCATEGORIZED_COLOR)}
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
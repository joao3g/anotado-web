import { Circle, Edit, Trash } from "lucide-react"
import { amountToCents, formatMoney, PAYMENT_METHOD_MAP, UNCATEGORIZED_COLOR, UNCATEGORIZED_TITLE } from "../utils"
import { DropdownMenu, type DropdownMenuItem } from "./DropdownMenu"
import type { Expense } from "../api/types/expense"
import { PaymentMethodBadge } from "./PaymentMethodBadge"
import { Badge } from "./Badge"

type ExpensesTableProps = {
    data: Expense[] | undefined
    onEditClick?: (expense: Expense) => void
    onDeleteClick?: (expense: Expense) => void
}

type BasicTableProps = {
    data: {
        color: string
        title: string
        description?: string[]
        valueCents: number // Integer cents
    }[]
    caption: {
        title: string
        description?: string
        action?: React.ReactNode // Shown at the right of the title, e.g. a "Ver todas" link
    }
}

// Fixed header (48px) and row heights (100px phones, 65px from md, border included): the Dashboard skeleton uses
// the same numbers, so nothing jumps when the data arrives. Long text is clamped (2 lines on phones, 1 from md);
// hover shows the full title.
export function BasicTable(props: BasicTableProps) {
    return (
        <div className="flex flex-col gap-3 w-full">
            <div className="flex justify-between items-start gap-3 h-12 px-6">
                <div className="flex flex-col min-w-0">
                    <span className="text-lg/6 font-[700] truncate">
                        {props.caption.title}
                    </span>
                    {props.caption.description ?
                        <span className="text-xs/[18px] text-neutral-600 truncate">
                            {props.caption.description}
                        </span>
                        : null}
                </div>
                {props.caption.action}
            </div>

            <div>
                {
                    props.data.map((entry, index) => {
                        return (
                            <div key={`basic-table-${index}`} className="flex justify-between items-center gap-3 h-[100px] md:h-[65px] px-6 border-t-1 border-slate-200">
                                <div className="flex gap-2 items-center min-w-0">
                                    <div className="size-10 shrink-0 rounded-full flex items-center justify-center" style={{ backgroundColor: `${entry.color}33` }}>
                                        <Circle color={entry.color} fill={entry.color} size={10} />
                                    </div>

                                    <div className="flex flex-col min-w-0">
                                        <span className="text-base/6 font-[600] break-words line-clamp-2 md:line-clamp-1" title={entry.title}>
                                            {entry.title}
                                        </span>
                                        {entry.description ? <span className="text-xs text-neutral-600 break-words line-clamp-2 md:line-clamp-1">
                                            {entry.description.map((description, index) => {
                                                if (index === (entry.description?.length ?? 0) - 1) return description;
                                                return `${description} · `;
                                            })}
                                        </span> : null}
                                    </div>
                                </div>

                                <span className="text-red-600 font-semibold text-sm whitespace-nowrap shrink-0">-{formatMoney(String(entry.valueCents))}</span>
                            </div>
                        )
                    })
                }
            </div>
        </div>
    )
}

// "6 de dez." UTC: the stored date is UTC midnight, so local time (UTC-3) would show the day before.
const shortDay = (date: string) => new Date(date).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });

function RecurrenceBadge({ expense }: { expense: Expense }) {
    if (!expense.recurrenceId) return null;
    return (
        <Badge variant="default">
            {expense.recurrence?.totalInstallments ? `${expense.installmentNumber}/${expense.recurrence.totalInstallments}` : "Recorrente"}
        </Badge>
    );
}

// The card name may wrap; the "•••• 4821" part never wraps or gets cut, so the digits are always readable.
function CardName({ card }: { card: NonNullable<Expense["card"]> }) {
    return (
        <span>
            {card.title}
            {card.lastFourDigits ? <span className="whitespace-nowrap">{` •••• ${card.lastFourDigits}`}</span> : null}
        </span>
    );
}

export function ExpensesTable(props: ExpensesTableProps) {
    // Only the actions the page passed: Editar, then Excluir last (red), with a divider between them.
    function menuItems(expense: Expense): DropdownMenuItem[] {
        const items: DropdownMenuItem[] = [];
        if (props.onEditClick) { const onEdit = props.onEditClick; items.push({ label: "Editar", icon: <Edit size={16} />, onSelect: () => onEdit(expense) }); }
        if (props.onEditClick && props.onDeleteClick) items.push("separator");
        if (props.onDeleteClick) { const onDelete = props.onDeleteClick; items.push({ label: "Excluir", icon: <Trash size={16} />, destructive: true, onSelect: () => onDelete(expense) }); }
        return items;
    }

    const hasOptions = Boolean(props.onEditClick || props.onDeleteClick);
    // Integer cents: the total of the rows shown (the search result while searching).
    const totalCents = props.data?.reduce((acc, expense) => acc + amountToCents(expense.amount), 0) ?? 0;
    const totalText = `-${formatMoney(String(totalCents))}`;
    const HEAD = "py-3 px-3 first:pl-6 text-left text-sm font-[400] text-neutral-600";
    const CELL = "py-3 px-3 first:pl-6 align-middle";

    return (
        <>
            {/* Desktop (xl and up): a real table, so screen readers can read rows and columns. */}
            <table className="hidden xl:table w-full border-collapse">
                <thead>
                    <tr className="border-b-1 border-slate-200">
                        <th scope="col" className={HEAD}>Descrição</th>
                        <th scope="col" className={HEAD}>Categoria</th>
                        <th scope="col" className={HEAD}>Pagamento</th>
                        <th scope="col" className={HEAD}>Compra</th>
                        <th scope="col" className={HEAD}>Vencimento</th>
                        <th scope="col" className={`${HEAD} text-right`}>Valor</th>
                        {hasOptions ? <th scope="col" className="w-14 pr-4"><span className="sr-only">Ações</span></th> : null}
                    </tr>
                </thead>
                <tbody>
                    {props.data?.map(expense => {
                        const categoryColor = `#${expense.category?.color ?? UNCATEGORIZED_COLOR}`;
                        // Debit and voucher are due on the purchase day: repeating the date hides the rows where it differs (credit).
                        const sameDay = expense.transactionDate.slice(0, 10) === expense.dueDate.slice(0, 10);

                        return (
                            <tr key={expense.id} className="border-b-1 border-slate-200">
                                {/* max-w-0 + w-full: this column gives up width first, and long text is cut ("…") instead of
                                    making the row taller. Hover shows it all; the edit form has the full text. */}
                                <td className={`${CELL} max-w-0 w-full`}>
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="text-base font-[600] truncate min-w-0" title={expense.title}>{expense.title}</span>
                                        <RecurrenceBadge expense={expense} />
                                    </div>
                                    {expense.description ? <span className="block text-[11px] text-neutral-600 truncate" title={expense.description}>{expense.description}</span> : null}
                                </td>
                                <td className={CELL}>
                                    <span className="flex items-center gap-2 text-sm text-neutral-600">
                                        <Circle size={10} color={categoryColor} fill={categoryColor} className="shrink-0" />
                                        {expense.category?.title ?? UNCATEGORIZED_TITLE}
                                    </span>
                                </td>
                                <td className={CELL}>
                                    <PaymentMethodBadge paymentMethod={expense.paymentMethod} card={expense.card} />
                                </td>
                                <td className={`${CELL} text-sm text-neutral-600 whitespace-nowrap`}>{shortDay(expense.transactionDate)}</td>
                                <td className={`${CELL} text-sm whitespace-nowrap`}>
                                    {sameDay ?
                                        <span className="text-neutral-400" aria-label="Mesmo dia da compra" title="Mesmo dia da compra">—</span>
                                        : <span className="text-ink font-[500]">{shortDay(expense.dueDate)}</span>}
                                </td>
                                <td className={`${CELL} text-right text-sm font-semibold text-red-600 whitespace-nowrap tabular-nums`}>
                                    -{formatMoney(String(amountToCents(expense.amount)))}
                                </td>
                                {hasOptions ?
                                    <td className="py-1 pr-4 w-14">
                                        <DropdownMenu label={`Mais opções para ${expense.title}`} items={menuItems(expense)} />
                                    </td>
                                    : null}
                            </tr>
                        );
                    })}
                </tbody>
                <tfoot>
                    <tr>
                        <th scope="row" colSpan={5} className={`${CELL} text-left text-sm font-[600] text-ink`}>Total</th>
                        <td className={`${CELL} text-right text-sm font-[700] text-red-600 whitespace-nowrap tabular-nums`}>{totalText}</td>
                        {hasOptions ? <td /> : null}
                    </tr>
                </tfoot>
            </table>

            {/* Phones and tablets: each row is one tap target that opens the edit form (delete is inside it). */}
            <ul className="xl:hidden">
                {props.data?.map(expense => {
                    const categoryColor = `#${expense.category?.color ?? UNCATEGORIZED_COLOR}`;
                    const amountText = `-${formatMoney(String(amountToCents(expense.amount)))}`;
                    const sameDay = expense.transactionDate.slice(0, 10) === expense.dueDate.slice(0, 10);

                    const content = (
                        <>
                            <div className="flex justify-between items-start gap-3">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    <span className="text-base font-[600] break-words min-w-0">{expense.title}</span>
                                    <RecurrenceBadge expense={expense} />
                                </div>
                                <span className="font-semibold text-sm text-red-600 whitespace-nowrap tabular-nums shrink-0 pt-0.5">{amountText}</span>
                            </div>

                            {expense.description ? <span className="block text-[11px] text-neutral-600 truncate">{expense.description}</span> : null}

                            <span className="flex flex-wrap items-center gap-x-1.5 mt-1 text-xs text-neutral-600">
                                <Circle size={10} color={categoryColor} fill={categoryColor} className="shrink-0" />
                                <span>{expense.category?.title ?? UNCATEGORIZED_TITLE}</span>
                                <span aria-hidden="true">·</span>
                                <span className="whitespace-nowrap">{shortDay(expense.transactionDate)}</span>
                                {sameDay ? null : <><span aria-hidden="true">·</span><span className="whitespace-nowrap text-ink font-[500]">{`vence ${shortDay(expense.dueDate)}`}</span></>}
                            </span>

                            <span className="block mt-0.5 text-xs text-neutral-600">
                                {expense.card ? <>Crédito · <CardName card={expense.card} /></> : PAYMENT_METHOD_MAP[expense.paymentMethod]}
                            </span>
                        </>
                    );

                    return (
                        <li key={expense.id} className="border-b-1 border-slate-200">
                            {props.onEditClick ?
                                <button
                                    type="button"
                                    aria-label={`Editar ${expense.title}, ${amountText}`}
                                    className="block w-full py-3 px-4 md:px-6 text-left cursor-pointer hover:bg-neutral-100/60 active:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                                    onClick={() => props.onEditClick?.(expense)}
                                >
                                    {content}
                                </button>
                                : <div className="py-3 px-4 md:px-6">{content}</div>}
                        </li>
                    );
                })}
                <li className="flex justify-between items-center gap-3 py-3 px-4 md:px-6 text-sm">
                    <span className="font-[600] text-ink">Total</span>
                    <span className="font-[700] text-red-600 whitespace-nowrap tabular-nums">{totalText}</span>
                </li>
            </ul>
        </>
    )
}

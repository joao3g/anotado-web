import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLoaderData, useParams } from "react-router";
import { isAxiosError } from "axios";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, FileText, X } from "lucide-react";
import { Button } from "../components/Button";
import { CardIcon } from "../components/Icon";
import { useToast } from "../hooks/useToast";
import { checkInvoice } from "../api/services/card.service";
import { updateExpense } from "../api/services/expense.service";
import { cardLabel, type Card, type InvoiceCheckResult, type InvoiceLine } from "../api/types/card";
import { amountToCents, formatMoney } from "../utils";
import { AddOrEditExpenseModal } from "../components/modals/AddOrEditExpenseModal";
import { cardsQuery } from "../queries/cards";
import { queryClient } from "../Routes";
import { FormAlert } from "../components/FormAlert";
import { PlanLimitNote } from "../components/PlanLimitNote";
import { getPlanLimit } from "../api/services/client";
import { planQuery } from "../queries/group";
import { nextMonthName } from "../plan";
import type { PlanSummary } from "../api/types/plan";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" as const;
const MAX_BYTES = { "application/pdf": 10 * 1024 * 1024, "text/csv": 1024 * 1024, [XLSX_TYPE]: 2 * 1024 * 1024 } as const;
const SIZE_MESSAGE = {
    "application/pdf": "O PDF pode ter no máximo 10 MB.",
    "text/csv": "O CSV pode ter no máximo 1 MB.",
    [XLSX_TYPE]: "O Excel pode ter no máximo 2 MB.",
} as const;

const IGNORED_LABEL = { PAYMENT: "Pagamento", REFUND: "Estorno / crédito", OTHER: "Outro", INVALID: "Não deu para ler" } as const;

type Move = InvoiceCheckResult["inPreviousInvoice"][number];

// Integer cents formatted as BRL. formatMoney drops the sign, so it is added back.
const money = (cents: number) => `${cents < 0 ? "-" : ""}${formatMoney(String(Math.abs(cents)))}`;
const lineMoney = (amount: string) => formatMoney(String(amountToCents(amount)));
const shortDate = (date: string | null) => date ? date.split("-").reverse().slice(0, 2).join("/") : "sem data";
// "YYYY-MM" -> "dezembro de 2026". Noon, so no time zone can move it to another month.
const monthName = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
// "YYYY-MM" moved by `delta` months. Only year and month numbers, no time zones.
const shiftMonth = (month: string, delta: number) => {
    const [year, monthNumber] = month.split("-").map(Number);
    const date = new Date(year!, monthNumber! - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const previousMonth = (month: string) => shiftMonth(month, -1);

// Month picker with arrows: <input type="month"> is plain text in Firefox and Safari desktop.
// Same box look as Input (see FIELD in Input.tsx).
function InvoiceMonthField(props: { value: string, onChange: (month: string) => void, disabled?: boolean }) {
    const labelId = useId();
    const name = monthName(props.value);
    const arrowClass = "flex items-center justify-center size-11 md:size-9 shrink-0 rounded-full text-neutral-600 hover:bg-neutral-100 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed";

    return (
        <div role="group" aria-labelledby={labelId} className="flex flex-col gap-y-1 flex-1 w-full">
            <span id={labelId} className="text-sm font-[500]">Mês de vencimento da fatura</span>
            <div className={`flex items-center justify-between w-full h-11 md:h-10 px-1 bg-white border-1 border-slate-200 rounded-full text-base md:text-sm text-ink ${props.disabled ? "opacity-50 cursor-not-allowed" : ""}`}>
                <button type="button" aria-label="Mês anterior" className={arrowClass} disabled={props.disabled} onClick={() => props.onChange(shiftMonth(props.value, -1))}>
                    <ChevronLeft size={18} />
                </button>
                <span aria-live="polite" className="text-center whitespace-nowrap">{name[0]!.toUpperCase() + name.slice(1)}</span>
                <button type="button" aria-label="Próximo mês" className={arrowClass} disabled={props.disabled} onClick={() => props.onChange(shiftMonth(props.value, 1))}>
                    <ChevronRight size={18} />
                </button>
            </div>
        </div>
    );
}

// Month of the last invoice that already closed ("YYYY-MM"): the one people usually want to check.
// Closes on closingDay; due in the closing month when dueDay > closingDay, else in the month after.
function lastClosedInvoiceMonth(card: Card) {
    const today = new Date();
    let month = today.getMonth() + (today.getDate() >= card.closingDay ? 0 : -1); // Month it closed (0-based, may be -1)
    if (card.dueDay <= card.closingDay) month += 1;
    const due = new Date(today.getFullYear(), month, 1);

    return `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}`;
}

function mediaTypeOf(file: File) {
    const name = file.name.toLowerCase();
    if (file.type === "application/pdf" || name.endsWith(".pdf")) return "application/pdf" as const;
    if (name.endsWith(".csv") || file.type === "text/csv") return "text/csv" as const;
    if (name.endsWith(".xlsx") || file.type === XLSX_TYPE) return XLSX_TYPE;
    return null;
}

// File -> base64 without the "data:...;base64," prefix.
function readAsBase64(file: File) {
    return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

// A new or moved expense changes Saídas, Dashboard, Cartões and the carryover.
function refreshExpenses() {
    queryClient.invalidateQueries({ queryKey: ['expenses'] });
    queryClient.invalidateQueries({ queryKey: ['expensesSummarized'] });
    queryClient.invalidateQueries({ queryKey: ['carryover'] });
}

// "Conferir fatura" (/cards/:id/invoice-check): upload the card invoice (PDF, CSV or Excel) and see what is missing in the app.
// The file is read on the server by Claude and never saved; the result lives only in this page's memory.
// Nothing is created or changed unless the user confirms it.
export default function Main() {
    const { id } = useParams();
    const data = useLoaderData<{ cards: Card[] }>();
    const { data: cards } = useQuery({ ...cardsQuery(), initialData: data.cards });
    const card = cards.find(card => card.id === id);

    return (
        <div className="flex flex-col w-full gap-6">
            <div className="flex flex-col gap-2">
                <Link to="/cards" className="flex items-center gap-1 w-max text-sm text-neutral-600 hover:text-brand">
                    <ArrowLeft size={16} /> Cartões
                </Link>
                <span className="text-2xl md:text-3xl font-[600]">Conferir fatura</span>
                {card ?
                    <div className="flex items-center gap-2 text-sm text-neutral-600">
                        <CardIcon color={card.color} />
                        <span>{cardLabel(card)} · fecha dia {card.closingDay} · vence dia {card.dueDay}</span>
                    </div>
                    : null}
            </div>

            {card ?
                <InvoiceCheck key={card.id} card={card} />
                : <span className="text-sm text-neutral-600">Cartão não encontrado. Volte para Cartões e escolha um cartão.</span>}
        </div>
    );
}

// What the plan still allows this month. null while the plan is unknown: then nothing is blocked (the API still checks).
function invoiceAllowance(summary: PlanSummary | undefined) {
    if (!summary || summary.limits.invoiceChecks === null) return null;
    const limit = summary.limits.invoiceChecks;
    const left = Math.max(0, limit - summary.usage.invoiceChecksThisMonth);
    const free = summary.plan.tier === "FREE";

    const text = free
        ? `${left} ${left === 1 ? "conferência disponível" : "conferências disponíveis"} este mês no plano Grátis.`
        : `${left} de ${limit} conferências disponíveis este mês.`;
    const usedUpText = free && limit === 1
        ? `Você já usou a conferência deste mês. Ela renova em 1º de ${nextMonthName()}.`
        : `Vocês já usaram as ${limit} conferências deste mês. Elas renovam em 1º de ${nextMonthName()}.`;

    return { usedUp: left === 0, text, usedUpText, free };
}

function InvoiceCheck({ card }: { card: Card }) {
    const { addToast } = useToast();
    const allowance = invoiceAllowance(useQuery(planQuery()).data);
    const allowanceId = useId();
    // 402: the monthly allowance is used up (e.g. another member checked meanwhile). Shown in the card, not a toast.
    const [planLimitMessage, setPlanLimitMessage] = useState("");

    const [month, setMonth] = useState(lastClosedInvoiceMonth(card));
    const [file, setFile] = useState<File>();
    const [checking, setChecking] = useState(false);
    const [result, setResult] = useState<InvoiceCheckResult>();
    const [addingLine, setAddingLine] = useState<number>(); // Index in missingInApp
    const [addedLines, setAddedLines] = useState<Set<number>>(new Set());
    const [movingIndex, setMovingIndex] = useState<number>(); // Index in inPreviousInvoice
    const [movedIndexes, setMovedIndexes] = useState<Set<number>>(new Set());
    // A suggested move can be a different purchase with the same amount: then the user adds the invoice line instead.
    const [addingMoveLine, setAddingMoveLine] = useState<number>(); // Index in inPreviousInvoice
    const [addedMoveLines, setAddedMoveLines] = useState<Set<number>>(new Set());
    // Moves land in this invoice, so their cents are added to the app total exactly.
    // A new expense may land in another invoice (it depends on its date), so the totals are only marked as outdated.
    const [movedCents, setMovedCents] = useState(0);
    const [totalsOutdated, setTotalsOutdated] = useState(false);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        await runCheck();
    }

    async function runCheck() {
        if (!month) return addToast("Escolha o mês da fatura.", "error");
        if (!file) return addToast("Escolha o arquivo da fatura (PDF, CSV ou Excel).", "error");

        const mediaType = mediaTypeOf(file);
        if (!mediaType) return addToast("Envie a fatura em PDF, CSV ou Excel (.xlsx).", "error");
        if (file.size > MAX_BYTES[mediaType]) return addToast(SIZE_MESSAGE[mediaType], "error");

        setChecking(true);
        setPlanLimitMessage("");
        try {
            const data = await readAsBase64(file);
            const checked = await checkInvoice(card.id, { month: `${month}-01`, mediaType, data });
            // An older API version does not send inPreviousInvoice: treat it as empty, so the page works whatever deploys first.
            setResult({ ...checked, inPreviousInvoice: checked.inPreviousInvoice ?? [] });
            setAddedLines(new Set());
            setMovedIndexes(new Set());
            setAddedMoveLines(new Set());
            setMovedCents(0);
            setTotalsOutdated(false);
        } catch (error) {
            const planLimit = getPlanLimit(error);
            if (planLimit) {
                setPlanLimitMessage(planLimit.message);
                return;
            }
            // The API sends pt-BR messages for every expected failure (size, limit, unreadable file, service down).
            const message = isAxiosError(error) && typeof error.response?.data?.message === "string" && error.response.status !== 500
                ? error.response.data.message
                : "Não foi possível conferir a fatura. Tente de novo.";
            addToast(message, "error");
        } finally {
            setChecking(false);
            // Only a successful check is counted, but a 402 means the count changed elsewhere: read it again either way.
            queryClient.invalidateQueries({ queryKey: planQuery().queryKey });
        }
    }

    const planLimitAlert = planLimitMessage
        ? <FormAlert variant="warning" title={allowance?.free === false ? "Limite do mês" : "Limite do plano Grátis"}>{planLimitMessage}</FormAlert>
        : null;
    // Above the button: how many checks are left, or why the button is disabled.
    const allowanceNote = allowance === null ? null
        : allowance.usedUp ? <PlanLimitNote id={allowanceId}>{allowance.usedUpText}</PlanLimitNote>
        : <span id={allowanceId} className="text-xs text-neutral-600">{allowance.text}</span>;
    const usedUp = allowance?.usedUp === true;

    function handleAdded() {
        if (addingLine !== undefined) setAddedLines(new Set(addedLines).add(addingLine));
        if (addingMoveLine !== undefined) setAddedMoveLines(new Set(addedMoveLines).add(addingMoveLine));
        setAddingLine(undefined);
        setAddingMoveLine(undefined);
        setTotalsOutdated(true);
        refreshExpenses();
    }

    // Only the date is sent: the backend recomputes the invoice (dueDate) from it and the card's closing day.
    async function handleMove(index: number, move: Move) {
        try {
            await updateExpense({ id: move.expense.id, date: move.suggestedDate });
            setMovedIndexes(new Set(movedIndexes).add(index));
            setMovedCents(cents => cents + amountToCents(move.expense.amount));
            setMovingIndex(undefined);
            refreshExpenses();
            addToast(`"${move.expense.title}" foi para a fatura de ${monthName(result!.month)}.`, "success");
        } catch {
            addToast("Não foi possível mover a despesa. Tente de novo.", "error");
        }
    }

    const lineToAdd: InvoiceLine | undefined = addingLine !== undefined ? result?.missingInApp[addingLine]
        : addingMoveLine !== undefined ? result?.inPreviousInvoice[addingMoveLine]?.line : undefined;
    const moveToConfirm = movingIndex !== undefined ? result?.inPreviousInvoice[movingIndex] : undefined;

    return (
        <>
            <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                <div className="flex flex-col gap-4 w-full lg:w-80 lg:shrink-0 bg-white border-1 border-slate-200 rounded-2xl p-6">
                    {!result ?
                        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                            <span className="text-sm text-neutral-600">
                                Envie a fatura do banco e veja o que já foi lançado no app e o que está faltando.
                            </span>

                            {/* Used up: said before the file is picked, not after the upload. */}
                            {usedUp ? allowanceNote : null}

                            <InvoiceMonthField value={month} onChange={setMonth} disabled={checking} />

                            <div className="flex flex-col gap-1">
                                <label htmlFor="invoice-file" className="text-sm font-[500]">Arquivo da fatura (PDF, CSV ou Excel)</label>
                                <label
                                    htmlFor="invoice-file"
                                    className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-1 border-dashed border-slate-200 text-sm cursor-pointer hover:bg-neutral-100 ${checking ? "pointer-events-none opacity-50" : ""}`}
                                >
                                    <FileText size={20} className="text-brand shrink-0" />
                                    <span className="truncate">{file ? file.name : "Escolher arquivo"}</span>
                                </label>
                                <input
                                    id="invoice-file"
                                    type="file"
                                    accept=".pdf,.csv,.xlsx,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                                    className="sr-only"
                                    onChange={(e) => setFile(e.target.files?.[0])}
                                    disabled={checking}
                                />
                            </div>

                            <span className="text-xs text-neutral-600">
                                A fatura é enviada à Anthropic (Claude) só para leitura e não fica salva no Anotado. Confira o resultado: a leitura pode errar.
                            </span>

                            {planLimitAlert}
                            {usedUp ? null : allowanceNote}

                            <Button variant="primary" type="submit" disabled={checking || usedUp} describedBy={allowance ? allowanceId : undefined}>
                                {checking ? "Lendo a fatura… pode levar até 1 minuto" : "Conferir"}
                            </Button>
                        </form>
                        :
                        <Summary
                            result={result}
                            movedCents={movedCents}
                            outdated={totalsOutdated}
                            checking={checking}
                            onCheckAgain={runCheck}
                            onRestart={() => { setResult(undefined); setFile(undefined); setPlanLimitMessage(""); }}
                            usedUp={usedUp}
                            allowanceId={allowance ? allowanceId : undefined}
                            limitNote={<>{planLimitAlert}{allowanceNote}</>}
                        />
                    }
                </div>

                <div className="flex flex-col gap-4 w-full min-w-0 bg-white border-1 border-slate-200 rounded-2xl p-6">
                    {result ?
                        <Results
                            result={result}
                            addedLines={addedLines}
                            movedIndexes={movedIndexes}
                            addedMoveLines={addedMoveLines}
                            onAdd={setAddingLine}
                            onMove={setMovingIndex}
                            onAddMoveLine={setAddingMoveLine}
                        />
                        :
                        <span className="text-sm text-neutral-600">
                            {checking ? "Lendo a fatura…"
                                : allowance ? "O resultado da conferência aparece aqui. Ele não fica salvo: conferir de novo usa outra conferência do mês."
                                : "O resultado da conferência aparece aqui. Ele não fica salvo: se sair desta página, é só conferir de novo."}
                        </span>
                    }
                </div>
            </div>

            {lineToAdd ?
                <AddOrEditExpenseModal
                    onClose={() => { setAddingLine(undefined); setAddingMoveLine(undefined); }}
                    onSuccess={handleAdded}
                    prefill={{
                        title: lineToAdd.description,
                        amountCents: amountToCents(lineToAdd.amount),
                        date: lineToAdd.date ?? new Date().toLocaleDateString("en-CA"),
                        cardId: card.id
                    }}
                />
                : null}

            {moveToConfirm && result ?
                <MoveConfirmModal
                    move={moveToConfirm}
                    month={result.month}
                    onConfirm={() => handleMove(movingIndex!, moveToConfirm)}
                    onClose={() => setMovingIndex(undefined)}
                />
                : null}
        </>
    );
}

type SummaryProps = {
    result: InvoiceCheckResult
    movedCents: number // Moved into this invoice after the check
    outdated: boolean // An expense was added after the check: its invoice depends on its date
    checking: boolean
    onCheckAgain: () => void
    onRestart: () => void
    usedUp: boolean // No checks left this month: "Conferir de novo" is disabled
    allowanceId?: string // The note that explains it (aria-describedby)
    limitNote: React.ReactNode
}

function Summary({ result, movedCents, outdated, checking, onCheckAgain, onRestart, usedUp, allowanceId, limitNote }: SummaryProps) {
    const invoiceCents = amountToCents(result.totals.invoiceCharges);
    const appCents = amountToCents(result.totals.app) + movedCents;
    const creditsCents = amountToCents(result.totals.invoiceCredits);

    return (
        <div className="flex flex-col gap-4">
            <span className="text-sm text-neutral-600">Fatura com vencimento em {monthName(result.month)}.</span>

            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                <div className="flex flex-col rounded-2xl bg-neutral-100/60 px-4 py-3">
                    <span className="text-xs text-neutral-600">Compras e tarifas na fatura</span>
                    <span className="text-lg font-[600]">{money(invoiceCents)}</span>
                </div>
                <div className="flex flex-col rounded-2xl bg-neutral-100/60 px-4 py-3">
                    <span className="text-xs text-neutral-600">Lançado no app</span>
                    <span className="text-lg font-[600]">{money(appCents)}</span>
                </div>
            </div>
            {invoiceCents !== appCents ?
                <span className="text-xs text-neutral-600 -mt-2">Diferença: {money(invoiceCents - appCents)}{creditsCents > 0 ? ` · Estornos e créditos na fatura: ${money(creditsCents)}` : ""}</span>
                : null}

            {outdated ?
                <div className="flex flex-col gap-2 rounded-2xl bg-brand/5 px-4 py-3">
                    <span className="text-xs text-neutral-600">Você adicionou despesas depois da conferência. Confira de novo para atualizar os totais e as listas.</span>
                    {limitNote}
                    <Button variant="primary" onClick={onCheckAgain} disabled={checking || usedUp} describedBy={allowanceId}>{checking ? "Lendo a fatura…" : "Conferir de novo"}</Button>
                </div>
                : null}

            <Button variant="secondary" onClick={onRestart} disabled={checking}>Conferir outra fatura</Button>
        </div>
    );
}

type ResultsProps = {
    result: InvoiceCheckResult
    addedLines: Set<number>
    movedIndexes: Set<number>
    addedMoveLines: Set<number>
    onAdd: (index: number) => void
    onMove: (index: number) => void
    onAddMoveLine: (index: number) => void
}

function Results({ result, addedLines, movedIndexes, addedMoveLines, onAdd, onMove, onAddMoveLine }: ResultsProps) {
    const allGood = result.missingInApp.length === 0 && result.notOnInvoice.length === 0 && result.inPreviousInvoice.length === 0;
    const previousMonthName = monthName(previousMonth(result.month)).split(" ")[0];

    return (
        <div className="flex flex-col gap-4">
            {allGood ?
                <div className="flex items-center gap-2 text-sm text-green-700">
                    <Check size={16} /> Tudo certo: todas as compras da fatura estão no app.
                </div>
                : null}

            {result.inPreviousInvoice.length ?
                <Section title={`Lançadas na fatura anterior (${result.inPreviousInvoice.length})`}>
                    <span className="text-xs text-neutral-600 pb-1">
                        Compras feitas perto do fechamento: o banco cobrou nesta fatura, mas o app colocou na de {previousMonthName}. Se for outra compra com o mesmo valor, adicione em vez de mover.
                    </span>
                    {result.inPreviousInvoice.map((move, index) => (
                        // The detail wraps: the bank's description is what tells the user if it is really the same purchase.
                        <Row key={move.expense.id} title={move.expense.title} detail={`Compra de ${shortDate(move.expense.transactionDate)} · na fatura: ${move.line.description} (${shortDate(move.line.date)})`} amount={lineMoney(move.expense.amount)} wrapDetail>
                            {movedIndexes.has(index) ?
                                <span className="flex items-center gap-1 text-xs text-green-700"><Check size={14} /> Movida</span>
                                : addedMoveLines.has(index) ?
                                    <span className="flex items-center gap-1 text-xs text-green-700"><Check size={14} /> Adicionada como outra compra</span>
                                    : <>
                                        <button type="button" className="text-sm text-brand font-[600] cursor-pointer hover:underline text-right" onClick={() => onMove(index)}>Mover para esta fatura</button>
                                        <button type="button" className="text-xs text-neutral-600 cursor-pointer hover:underline text-right" onClick={() => onAddMoveLine(index)}>É outra compra? Adicionar</button>
                                    </>
                            }
                        </Row>
                    ))}
                </Section>
                : null}

            {result.missingInApp.length ?
                <Section title={`Faltando no app (${result.missingInApp.length})`}>
                    {result.missingInApp.map((line, index) => (
                        <Row key={index} title={line.description} detail={`${shortDate(line.date)}${line.kind === "FEE" ? " · tarifa" : ""}`} amount={lineMoney(line.amount)}>
                            {line.installment ?
                                <span className="text-xs text-neutral-600 text-right">Parcela {line.installment.number}/{line.installment.total}: cadastre em Recorrências</span>
                                : addedLines.has(index) ?
                                    <span className="flex items-center gap-1 text-xs text-green-700"><Check size={14} /> Adicionada</span>
                                    : <button type="button" className="text-sm text-brand font-[600] cursor-pointer hover:underline" onClick={() => onAdd(index)}>Adicionar</button>
                            }
                        </Row>
                    ))}
                </Section>
                : null}

            {result.notOnInvoice.length ?
                <Section title={`No app, mas não na fatura (${result.notOnInvoice.length})`}>
                    {result.notOnInvoice.map(expense => (
                        <Row key={expense.id} title={expense.title} detail={shortDate(expense.transactionDate)} amount={lineMoney(expense.amount)} />
                    ))}
                </Section>
                : null}

            {result.matched.length ?
                <Section title={`Encontradas (${result.matched.length})`} collapsed>
                    {result.matched.map(({ line, expense }) => (
                        <Row key={expense.id} title={expense.title} detail={`${shortDate(line.date)} · na fatura: ${line.description}`} amount={lineMoney(expense.amount)} />
                    ))}
                </Section>
                : null}

            {result.ignored.length ?
                <Section title={`Não comparadas (${result.ignored.length})`} collapsed>
                    {result.ignored.map((line, index) => (
                        <Row key={index} title={line.description} detail={`${shortDate(line.date)} · ${IGNORED_LABEL[line.reason]}`} amount={lineMoney(line.amount)} />
                    ))}
                </Section>
                : null}
        </div>
    );
}

type MoveConfirmModalProps = {
    move: Move
    month: string // "YYYY-MM" of the invoice being checked
    onConfirm: () => Promise<void>
    onClose: () => void
}

// Shows the old and new purchase date before anything changes: a date is never changed silently.
function MoveConfirmModal({ move, month, onConfirm, onClose }: MoveConfirmModalProps) {
    const [saving, setSaving] = useState(false);

    async function confirm() {
        setSaving(true);
        await onConfirm();
        setSaving(false);
    }

    return (
        <div className="fixed inset-0 z-900 bg-black/60 flex items-center justify-center" onClick={onClose}>
            <div className="flex flex-col gap-4 bg-white p-6 rounded-2xl w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto" onClick={(event) => event.stopPropagation()}>
                <div className="flex flex-row justify-between gap-2">
                    <span className="text-lg font-[600]">Mover para a fatura de {monthName(month)}?</span>
                    <X onClick={onClose} className="cursor-pointer shrink-0" aria-label="Fechar" />
                </div>

                <span className="text-sm text-neutral-600">
                    "{move.expense.title}" ({lineMoney(move.expense.amount)}) está na fatura de {monthName(previousMonth(month))}.
                    Para ir para esta fatura, a data da compra muda:
                </span>

                <div className="flex items-center justify-center gap-3 rounded-2xl bg-neutral-100/60 px-4 py-3 text-sm">
                    <span>{move.expense.transactionDate.split("-").reverse().join("/")}</span>
                    <ArrowRight size={16} className="text-neutral-600" />
                    <span className="font-[600]">{move.suggestedDate.split("-").reverse().join("/")}</span>
                </div>

                <span className="text-xs text-neutral-600">O valor não muda. Os totais das duas faturas são atualizados.</span>

                <div className="flex flex-col-reverse md:flex-row gap-2">
                    <Button variant="secondary" type="button" onClick={onClose} disabled={saving}>Cancelar</Button>
                    <Button variant="primary" type="button" onClick={confirm} disabled={saving}>{saving ? "Movendo…" : "Mover"}</Button>
                </div>
            </div>
        </div>
    );
}

function Section(props: { title: string, collapsed?: boolean, children: React.ReactNode }) {
    return (
        <details open={!props.collapsed} className="group flex flex-col">
            <summary className="text-sm font-[600] cursor-pointer select-none py-1">{props.title}</summary>
            <div className="flex flex-col divide-y divide-slate-200">{props.children}</div>
        </details>
    );
}

function Row(props: { title: string, detail: string, amount: string, wrapDetail?: boolean, children?: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3 py-2">
            <div className="flex flex-col min-w-0">
                <span className="text-sm truncate">{props.title}</span>
                <span className={`text-xs text-neutral-600 ${props.wrapDetail ? "break-words" : "truncate"}`}>{props.detail}</span>
            </div>
            <div className="flex flex-col items-end shrink-0 gap-1 max-w-[45%]">
                <span className="text-sm font-[600]">{props.amount}</span>
                {props.children}
            </div>
        </div>
    );
}

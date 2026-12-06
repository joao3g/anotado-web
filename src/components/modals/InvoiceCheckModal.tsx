import { useState } from "react";
import { isAxiosError } from "axios";
import { Check, FileText, X } from "lucide-react";
import { Button } from "../Button";
import { Input } from "../Input";
import { useToast } from "../../hooks/useToast";
import { checkInvoice } from "../../api/services/card.service";
import { cardLabel, type Card, type InvoiceCheckResult, type InvoiceLine } from "../../api/types/card";
import { amountToCents, formatMoney } from "../../utils";
import { AddOrEditExpenseModal } from "./AddOrEditExpenseModal";
import { queryClient } from "../../Routes";

const MAX_BYTES = { "application/pdf": 10 * 1024 * 1024, "text/csv": 1024 * 1024 } as const;

const IGNORED_LABEL = { PAYMENT: "Pagamento", REFUND: "Estorno / crédito", OTHER: "Outro", INVALID: "Não deu para ler" } as const;

// Integer cents formatted as BRL. formatMoney drops the sign, so it is added back.
const money = (cents: number) => `${cents < 0 ? "-" : ""}${formatMoney(String(Math.abs(cents)))}`;
const lineMoney = (amount: string) => formatMoney(String(amountToCents(amount)));
const shortDate = (date: string | null) => date ? date.split("-").reverse().slice(0, 2).join("/") : "sem data";

// Month of the last invoice that already closed ("YYYY-MM"): the one people usually want to check.
// Closes on closingDay; due in the closing month when dueDay > closingDay, else in the month after.
function lastClosedInvoiceMonth(card: Card) {
    const today = new Date();
    let year = today.getFullYear();
    let month = today.getMonth() + (today.getDate() >= card.closingDay ? 0 : -1); // Month it closed (0-based, may be -1)
    if (card.dueDay <= card.closingDay) month += 1;
    const due = new Date(year, month, 1);
    year = due.getFullYear();

    return `${year}-${String(due.getMonth() + 1).padStart(2, "0")}`;
}

function mediaTypeOf(file: File) {
    const name = file.name.toLowerCase();
    if (file.type === "application/pdf" || name.endsWith(".pdf")) return "application/pdf" as const;
    if (name.endsWith(".csv") || file.type === "text/csv") return "text/csv" as const;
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

type InvoiceCheckModalProps = {
    card: Card
    onClose: () => void
}

// "Conferir fatura": upload the card invoice (PDF or CSV) and see what is missing in the app.
// The file is read on the server by Claude and never saved. Nothing is created unless the user saves it.
export function InvoiceCheckModal(props: InvoiceCheckModalProps) {
    const { addToast } = useToast();

    const [month, setMonth] = useState(lastClosedInvoiceMonth(props.card));
    const [file, setFile] = useState<File>();
    const [checking, setChecking] = useState(false);
    const [result, setResult] = useState<InvoiceCheckResult>();
    const [addingLine, setAddingLine] = useState<number>(); // Index in missingInApp
    const [addedLines, setAddedLines] = useState<Set<number>>(new Set());

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (!month) return addToast("Escolha o mês da fatura.", "error");
        if (!file) return addToast("Escolha o arquivo da fatura (PDF ou CSV).", "error");

        const mediaType = mediaTypeOf(file);
        if (!mediaType) return addToast("Envie a fatura em PDF ou CSV.", "error");
        if (file.size > MAX_BYTES[mediaType]) return addToast(mediaType === "application/pdf" ? "O PDF pode ter no máximo 10 MB." : "O CSV pode ter no máximo 1 MB.", "error");

        setChecking(true);
        try {
            const data = await readAsBase64(file);
            setResult(await checkInvoice(props.card.id, { month: `${month}-01`, mediaType, data }));
            setAddedLines(new Set());
        } catch (error) {
            // The API sends pt-BR messages for every expected failure (size, limit, unreadable file, service down).
            const message = isAxiosError(error) && typeof error.response?.data?.message === "string" && error.response.status !== 500
                ? error.response.data.message
                : "Não foi possível conferir a fatura. Tente de novo.";
            addToast(message, "error");
        } finally {
            setChecking(false);
        }
    }

    function handleAdded() {
        if (addingLine !== undefined) setAddedLines(new Set(addedLines).add(addingLine));
        setAddingLine(undefined);
        // The new expense changes Saídas, Dashboard, Cartões and the carryover.
        queryClient.invalidateQueries({ queryKey: ['expenses'] });
        queryClient.invalidateQueries({ queryKey: ['expensesSummarized'] });
        queryClient.invalidateQueries({ queryKey: ['carryover'] });
    }

    const lineToAdd: InvoiceLine | undefined = addingLine !== undefined ? result?.missingInApp[addingLine] : undefined;
    const monthName = new Date(`${month}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

    return (
        <>
            <div className="fixed inset-0 z-900 bg-black/60 flex items-center justify-center" onClick={props.onClose}>
                <div
                    className="flex flex-col gap-4 bg-white p-6 rounded-2xl w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto"
                    onClick={(event) => event.stopPropagation()}
                >
                    <div className="flex flex-row justify-between gap-2">
                        <div className="flex flex-col">
                            <span className="text-xl font-[600]">Conferir fatura</span>
                            <span className="text-xs text-neutral-600">{cardLabel(props.card)}</span>
                        </div>
                        <X onClick={props.onClose} className="cursor-pointer shrink-0" aria-label="Fechar" />
                    </div>

                    {!result ?
                        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                            <span className="text-sm text-neutral-600">
                                Envie a fatura do banco e veja o que já foi lançado no app e o que está faltando.
                            </span>

                            <Input label="Mês de vencimento da fatura" type="month" value={month} onChange={(e) => setMonth(e.target.value)} disabled={checking} />

                            <div className="flex flex-col gap-1">
                                <label htmlFor="invoice-file" className="text-sm font-[500]">Arquivo da fatura (PDF ou CSV)</label>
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
                                    accept=".pdf,.csv,application/pdf,text/csv"
                                    className="sr-only"
                                    onChange={(e) => setFile(e.target.files?.[0])}
                                    disabled={checking}
                                />
                            </div>

                            <span className="text-xs text-neutral-600">
                                A fatura é enviada à Anthropic (Claude) só para leitura e não fica salva no Anotado. Confira o resultado: a leitura pode errar.
                            </span>

                            <Button variant="primary" type="submit" disabled={checking}>
                                {checking ? "Lendo a fatura… pode levar até 1 minuto" : "Conferir"}
                            </Button>
                        </form>
                        :
                        <InvoiceResult
                            result={result}
                            monthName={monthName}
                            addedLines={addedLines}
                            onAdd={setAddingLine}
                            onRestart={() => { setResult(undefined); setFile(undefined); }}
                            onClose={props.onClose}
                        />
                    }
                </div>
            </div>

            {/* Rendered last: same layer as this modal, so it must come after it to be on top. */}
            {lineToAdd ?
                <AddOrEditExpenseModal
                    onClose={() => setAddingLine(undefined)}
                    onSuccess={handleAdded}
                    prefill={{
                        title: lineToAdd.description,
                        amountCents: amountToCents(lineToAdd.amount),
                        date: lineToAdd.date ?? new Date().toLocaleDateString("en-CA"),
                        cardId: props.card.id
                    }}
                />
                : null}
        </>
    );
}

type InvoiceResultProps = {
    result: InvoiceCheckResult
    monthName: string
    addedLines: Set<number>
    onAdd: (index: number) => void
    onRestart: () => void
    onClose: () => void
}

function InvoiceResult({ result, monthName, addedLines, onAdd, onRestart, onClose }: InvoiceResultProps) {
    const invoiceCents = amountToCents(result.totals.invoiceCharges);
    const appCents = amountToCents(result.totals.app);
    const creditsCents = amountToCents(result.totals.invoiceCredits);
    const allGood = result.missingInApp.length === 0 && result.notOnInvoice.length === 0;

    return (
        <div className="flex flex-col gap-4">
            <span className="text-sm text-neutral-600">Fatura com vencimento em {monthName}.</span>

            <div className="grid grid-cols-2 gap-2">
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

            {allGood ?
                <div className="flex items-center gap-2 text-sm text-green-700">
                    <Check size={16} /> Tudo certo: todas as compras da fatura estão no app.
                </div>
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

            <div className="flex flex-col-reverse md:flex-row gap-2">
                <Button variant="secondary" onClick={onRestart}>Conferir outra fatura</Button>
                <Button variant="primary" onClick={onClose}>Fechar</Button>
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

function Row(props: { title: string, detail: string, amount: string, children?: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3 py-2">
            <div className="flex flex-col min-w-0">
                <span className="text-sm truncate">{props.title}</span>
                <span className="text-xs text-neutral-600 truncate">{props.detail}</span>
            </div>
            <div className="flex flex-col items-end shrink-0 gap-1 max-w-[45%]">
                <span className="text-sm font-[600]">{props.amount}</span>
                {props.children}
            </div>
        </div>
    );
}

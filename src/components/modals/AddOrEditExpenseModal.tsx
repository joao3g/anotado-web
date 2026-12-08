import { useEffect, useState } from "react";
import { Input, SegmentedControl, Select } from "../Input";
import { Button } from "../Button";
import { Modal } from "./Modal";
import { CreditCard, Ticket, Trash, Wallet } from "lucide-react";
import { listCategories } from "../../api/services/category.service";
import { listCards } from "../../api/services/card.service";
import { cardLabel, type Card } from "../../api/types/card";
import { createExpense, updateExpense } from "../../api/services/expense.service";
import { PaymentMethod, type Expense } from "../../api/types/expense";
import { useToast } from "../../hooks/useToast";
import { useDate } from "../../hooks/useDate";
import { amountToCents, centsToAmountString, formatMoney, inputToCents, monthOfDateString } from "../../utils";

type AddOrEditExpenseModalProps = {
    onClose: () => void
    onSuccess: () => void
    data?: Expense
    // Starts a NEW credit expense with these values (e.g. a line missing from the card invoice). The user still saves it.
    prefill?: { title: string, amountCents: number, date: string, cardId: string }
    // Editing only: shows "Excluir despesa" (on phones the rows have no "⋯" menu, so delete lives here).
    onDeleteClick?: () => void
}

type FieldErrors = Partial<Record<"amount" | "title" | "card" | "category", string>>;

// "2027-01-10" -> "10 de janeiro de 2027". UTC: the string is a calendar day, so no time zone can shift it.
const longDate = (isoDate: string) => new Date(`${isoDate}T00:00:00.000Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function AddOrEditExpenseModal(props: AddOrEditExpenseModalProps) {

    // A new expense starts as Débito (Crédito when prefilled from a card invoice): saving with nothing chosen did nothing before.
    const [paymentMethod, setPaymentMethod] = useState<typeof PaymentMethod[keyof typeof PaymentMethod] | undefined>(props.data?.paymentMethod ?? (props.prefill ? "CREDIT" : "DEBIT"));
    const [title, setTitle] = useState(props.data?.title || props.prefill?.title || "");
    // Integer cents: no float math in the form.
    const [amountCents, setAmountCents] = useState(props.data ? amountToCents(props.data.amount) : props.prefill?.amountCents ?? 0);
    // "YYYY-MM-DD" string end to end: no Date object, so Brazil (UTC-3) never shifts the day.
    // The API sends UTC midnight ("2026-12-05T00:00:00.000Z"), so the first 10 chars are the stored day.
    const [date, setDate] = useState(props.data?.transactionDate ? props.data.transactionDate.slice(0, 10) : props.prefill?.date ?? new Date().toLocaleDateString("en-CA"));
    // "" when the expense has no category (its category was deleted).
    const [categoryId, setCategoryId] = useState(props.data?.category?.id || "");
    const [categoryOptions, setCategoryOptions] = useState<{ value: string, title: string, selected?: boolean }[]>();
    // Only used for CREDIT. "" = no card chosen yet.
    const [cardId, setCardId] = useState(props.data?.card?.id || props.prefill?.cardId || "");
    const [cardOptions, setCardOptions] = useState<{ value: string, title: string, selected?: boolean }[]>();
    const [cards, setCards] = useState<Card[]>([]); // For the "Fecha dia X · vence dia Y" hint
    const [description, setDescription] = useState(props.data?.description || "");
    // True while the request runs: the button is disabled, so a double tap can't create the expense twice.
    const [saving, setSaving] = useState(false);
    // Shown next to each field (red text, aria-invalid). A field's error clears when it changes.
    const [errors, setErrors] = useState<FieldErrors>({});
    const clearError = (field: keyof FieldErrors) => setErrors(current => ({ ...current, [field]: undefined }));

    const { addToast } = useToast();
    const selectedCard = paymentMethod === "CREDIT" ? cards.find(card => card.id === cardId) : undefined;
    const { currentDate, setCurrentDate } = useDate();

    // Success toast. When the expense lands in another month than the one on screen (a Crédito purchase goes to
    // the invoice's due month), it would seem to vanish: say which month and offer "Ver mês".
    // The month comes from the due date string ("YYYY-MM-DD"), never from a Date parsed as UTC.
    function toastSaved(message: string, dueDate: string) {
        const savedMonth = monthOfDateString(dueDate);
        const sameMonth = savedMonth.getFullYear() === currentDate.getFullYear() && savedMonth.getMonth() === currentDate.getMonth();
        if (sameMonth) return addToast(message, "success");

        const monthName = savedMonth.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
        addToast(paymentMethod === "CREDIT" ? message : `Despesa salva em ${monthName}.`, "success", {
            label: "Ver mês",
            onClick: () => setCurrentDate(savedMonth)
        });
    }

    async function insertOrUpdateExpense(event: React.FormEvent) {
        event.preventDefault(); // A <form>: no page reload
        if (saving) return;

        if (!paymentMethod) return addToast("Escolha a forma de pagamento.", "error");

        const found: FieldErrors = {};
        if (amountCents <= 0) found.amount = "Informe um valor maior que zero.";
        if (!title.trim()) found.title = "Dê um nome à despesa.";
        // Every CREDIT expense needs a card: its closing day decides the invoice month.
        if (paymentMethod === "CREDIT" && !cardId) found.card = cardOptions?.length ? "Selecione um cartão." : "Cadastre um cartão na página Cartões.";
        // A new expense needs a category. An existing one may stay "Sem categoria".
        if (!props.data && !categoryId) found.category = "Selecione uma categoria.";

        setErrors(found);
        if (Object.values(found).some(Boolean)) {
            // Focus the first field with a problem, after React draws the errors.
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[role=dialog] [aria-invalid=true]")?.focus());
            return;
        }

        setSaving(true);

        try {
            if (paymentMethod) {
                const data = {
                    title,
                    description,
                    // The API takes a JSON number: "150.00" -> 150. The backend rejects anything with more than 2 decimals.
                    amount: Number(centsToAmountString(amountCents)),
                    date,
                    paymentMethod
                };

                if (props.data) {
                    // No category selected = not sent, so the backend keeps the current value (no category).
                    // Card sent only when it changed (CREDIT only): the backend recomputes the invoice date when it is sent.
                    const card = paymentMethod === "CREDIT" && cardId !== props.data.card?.id ? cardId : undefined;
                    const dueDate = await updateExpense({ id: props.data.id, ...data, category: categoryId || undefined, card });
                    toastSaved(paymentMethod === "CREDIT" && dueDate ? `Despesa editada. Está na fatura que vence em ${longDate(dueDate.slice(0, 10))}.` : "Despesa editada com sucesso!", (dueDate ?? date).slice(0, 10));
                }
                else {
                    const dueDate = await createExpense({ ...data, category: categoryId, card: paymentMethod === "CREDIT" ? cardId : undefined });
                    toastSaved(paymentMethod === "CREDIT" && dueDate ? `Despesa salva na fatura que vence em ${longDate(dueDate.slice(0, 10))}.` : "Despesa criada com sucesso!", (dueDate ?? date).slice(0, 10));
                }

                props.onSuccess();
            }
        } catch {
            addToast("Erro ao inserir despesa!", "error");
        } finally {
            setSaving(false);
        }
    }

    useEffect(() => {
        async function updateCategoriesOptions() {
            try {
                const categories = await listCategories();
                if (categories.length > 0) {
                    setCategoryOptions(categories.map(category => ({ 
                        value: category.id, 
                        title: category.title, 
                        selected: category.id === props.data?.category?.id
                    })));
                }
            } catch {
                addToast("Erro ao buscar categorias!", "error");
            }
        }

        async function updateCardOptions() {
            try {
                const cards = await listCards();
                setCards(cards);
                setCardOptions(cards.map(card => ({
                    value: card.id,
                    title: cardLabel(card),
                    selected: card.id === (props.data?.card?.id ?? props.prefill?.cardId)
                })));
            } catch {
                addToast("Erro ao buscar cartões!", "error");
            }
        }

        updateCategoriesOptions();
        updateCardOptions();

    // Runs once when the modal opens. addToast is a new function on every render, so listing it would reload the options after each toast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Modal
            title={props.data ? "Editar despesa" : "Nova despesa"}
            description={<>Mapeie o que você gasta. <br />Compras no crédito são debitadas apenas na data de vencimento.</>}
            onClose={props.onClose}
            onSubmit={insertOrUpdateExpense}
            focusFirstField={!props.data}
        >
            {/* Valor first: it is what people know when they sit down to note an expense. */}
            <Input
                type="text"
                label="Valor (R$)"
                inputMode="numeric"
                value={formatMoney(String(amountCents))}
                onChange={(e) => { setAmountCents(inputToCents(e.target.value)); clearError("amount"); }}
                error={errors.amount}
            />

            <Input
                type="text"
                label="Descrição"
                value={title}
                onChange={(e) => { setTitle(e.target.value); clearError("title"); }}
                placeholder="Ex.: Feira da semana"
                error={errors.title}
            />

            <SegmentedControl
                label="Forma de pagamento"
                value={paymentMethod}
                onChange={(value) => { setPaymentMethod(value); clearError("card"); }}
                options={[
                    { value: "DEBIT", label: "Débito", icon: <Wallet size={16} /> },
                    { value: "CREDIT", label: "Crédito", icon: <CreditCard size={16} /> },
                    { value: "VOUCHER", label: "Vale", icon: <Ticket size={16} /> },
                ]}
            />

            {paymentMethod === "CREDIT" ?
                (cardOptions && cardOptions.length === 0 ?
                    <span className={`text-xs ${errors.card ? "text-red-600" : "text-orange-600"}`}>
                        Nenhum cartão cadastrado. Cadastre um cartão na página Cartões para registrar compras no crédito.
                    </span>
                    :
                    <div className="flex flex-col gap-1">
                        <Select
                            label="Cartão"
                            options={cardOptions}
                            onChange={(e) => { setCardId(e.target.value); clearError("card"); }}
                            error={errors.card}
                            aria-describedby={selectedCard ? "expense-card-hint" : undefined}
                        />
                        {/* Only the card's days, not a predicted due date: the backend decides the invoice,
                            and the toast after saving shows the exact due date. */}
                        {selectedCard ?
                            <span id="expense-card-hint" className="text-xs text-neutral-600">
                                {`Fecha dia ${selectedCard.closingDay} · vence dia ${selectedCard.dueDay}. Compras no dia do fechamento entram na fatura seguinte.`}
                            </span>
                            : null}
                    </div>
                )
                : null}

            <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                <Input
                    type="date"
                    label="Data da compra"
                    value={date}
                    onChange={(e) => { setDate(e.target.value) }}
                />

                <Select
                    label="Categoria"
                    options={categoryOptions}
                    onChange={(e) => { setCategoryId(e.target.value); clearError("category"); }}
                    error={errors.category}
                />
            </div>

            <Input
                type="text"
                label="Anotação (opcional)"
                value={description}
                onChange={(e) => { setDescription(e.target.value); }}
                placeholder="Adicione uma anotação..."
            />

            <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 mt-2">
                {props.data && props.onDeleteClick ?
                    <div>
                        <Button variant="ghost" type="button" disabled={saving} onClick={props.onDeleteClick}>
                            <span className="flex items-center gap-2 text-red-600"><Trash size={16} />Excluir despesa</span>
                        </Button>
                    </div>
                    : <span className="hidden sm:block" />}

                <div className="flex flex-row justify-end gap-x-3">
                    <div>
                        <Button variant="secondary" type="button" onClick={props.onClose}>Cancelar</Button>
                    </div>
                    <div>
                        <Button variant="primary" type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar despesa"}</Button>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
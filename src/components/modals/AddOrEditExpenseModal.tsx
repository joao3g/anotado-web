import { useEffect, useState } from "react";
import { Input, SelectCard, Select } from "../Input";
import { Button } from "../Button";
import { CreditCard, Ticket, Wallet, X } from "lucide-react";
import { listCategories } from "../../api/services/category.service";
import { listCards } from "../../api/services/card.service";
import { cardLabel } from "../../api/types/card";
import { createExpense, updateExpense } from "../../api/services/expense.service";
import { PaymentMethod, type Expense } from "../../api/types/expense";
import { useToast } from "../../hooks/useToast";
import { amountToCents, centsToAmountString, formatMoney, inputToCents } from "../../utils";

type AddOrEditExpenseModalProps = {
    onClose: React.MouseEventHandler
    onSuccess: React.MouseEventHandler
    data?: Expense
    // Starts a NEW credit expense with these values (e.g. a line missing from the card invoice). The user still saves it.
    prefill?: { title: string, amountCents: number, date: string, cardId: string }
}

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
    const [description, setDescription] = useState(props.data?.description || "");
    // True while the request runs: the button is disabled, so a double tap can't create the expense twice.
    const [saving, setSaving] = useState(false);

    const { addToast } = useToast();

    async function insertOrUpdateExpense(e: React.MouseEvent) {
        if (saving) return;

        if (!title.trim()) return addToast("Dê um nome à despesa.", "error");
        if (amountCents <= 0) return addToast("Informe um valor maior que zero.", "error");
        if (!paymentMethod) return addToast("Escolha a forma de pagamento.", "error");
        // A new expense needs a category. An existing one may stay "Sem categoria".
        if (!props.data && !categoryId) return addToast("Selecione uma categoria.", "error");
        // Every CREDIT expense needs a card: its closing day decides the invoice month.
        if (paymentMethod === "CREDIT" && !cardId) {
            return addToast(cardOptions?.length ? "Selecione um cartão." : "Cadastre um cartão na página Cartões.", "error");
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
                    addToast(paymentMethod === "CREDIT" && dueDate ? `Despesa editada. Está na fatura que vence em ${longDate(dueDate)}.` : "Despesa editada com sucesso!", "success");
                }
                else {
                    const dueDate = await createExpense({ ...data, category: categoryId, card: paymentMethod === "CREDIT" ? cardId : undefined });
                    addToast(paymentMethod === "CREDIT" && dueDate ? `Despesa salva na fatura que vence em ${longDate(dueDate)}.` : "Despesa criada com sucesso!", "success");
                }

                props.onSuccess(e);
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
        <div className="fixed inset-0 z-900 bg-black/60 flex items-center justify-center" onClick={props.onClose}>
            <div className="flex flex-col gap-4 bg-white p-6 rounded-2xl w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto" onClick={(event) => event.stopPropagation()}>
                <div className="flex flex-row justify-between">
                    <div className="flex flex-col">
                        <span className="text-xl font-[600]">
                            { props.data ? "Editar despesa" : "Nova despesa" }
                        </span>
                        <span className="text-xs text-neutral-600">
                            Mapeie o que você gasta. <br />Compras no crédito são debitadas apenas na data de vencimento.
                        </span>
                    </div>
                    <X
                        onClick={props.onClose}
                        className="cursor-pointer"
                    />
                </div>

                <div className="flex gap-2">
                    <SelectCard
                        icon={<Wallet size={16} />}
                        title="Débito"
                        description="Impacta sua carteira hoje"
                        selected={paymentMethod === "DEBIT" ? true : false}
                        onClick={() => setPaymentMethod("DEBIT")}
                    />

                    <SelectCard
                        icon={<CreditCard size={16} />}
                        title="Crédito"
                        description="Impacta na próxima fatura"
                        selected={paymentMethod === "CREDIT" ? true : false}
                        onClick={() => setPaymentMethod("CREDIT")}
                    />

                    <SelectCard
                        icon={<Ticket size={16} />}
                        title="Vale"
                        description="Alimentação / benefício"
                        selected={paymentMethod === "VOUCHER" ? true : false}
                        onClick={() => setPaymentMethod("VOUCHER")}
                    />
                </div>

                <Input
                    type="text"
                    label="Descrição"
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); }}
                    placeholder="Ex.: Feira da semana"
                />

                <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                    <Input
                        type="text"
                        label="Valor (R$)"
                        inputMode="numeric"
                        value={formatMoney(String(amountCents))}
                        onChange={(e) => { setAmountCents(inputToCents(e.target.value)); }}
                    />

                    <Input
                        type="date"
                        label="Data da saída"
                        value={date}
                        onChange={(e) => { setDate(e.target.value) }}
                    />
                </div>

                {paymentMethod === "CREDIT" ?
                    (cardOptions && cardOptions.length === 0 ?
                        <span className="text-xs text-orange-600">
                            Nenhum cartão cadastrado. Cadastre um cartão na página Cartões para registrar compras no crédito.
                        </span>
                        :
                        <Select
                            label="Cartão"
                            options={cardOptions}
                            onChange={(e) => { setCardId(e.target.value); }}
                        />
                    )
                    : null}

                <Select
                    label="Categoria"
                    options={categoryOptions}
                    onChange={(e) => { setCategoryId(e.target.value); }}
                />

                <Input
                    type="text"
                    label="Anotação (Opcional)"
                    value={description}
                    onChange={(e) => { setDescription(e.target.value); }}
                    placeholder="Adicione uma anotação..."
                />

                <div className="flex flex-row justify-end gap-x-3 mt-2">
                    <div>
                        <Button
                            variant="secondary"
                            onClick={props.onClose}
                        >Cancelar</Button>
                    </div>

                    <div>
                        <Button
                            variant="primary"
                            onClick={(e) => insertOrUpdateExpense(e)}
                            disabled={saving}
                        >{ saving ? "Salvando..." : props.data ? "Editar despesa" : "Cadastrar despesa" }</Button>
                    </div>
                    {/* <Button>Cadastrar</Button> */}
                </div>
            </div>
        </div>
    );
}
import { CalendarDays, CreditCard, Download, Lock, MessageCircle, Moon, Repeat, ShieldCheck, ShoppingCart, Smartphone, Users, Wallet } from "lucide-react";
import { Reveal } from "./Reveal";
import { ChatDemo } from "./ChatDemo";
import { monthBars, money } from "./sampleMonth";

const TILE = "min-w-0 p-6 md:p-7 bg-white border-1 border-slate-200 rounded-[28px] overflow-hidden";

function TileIcon(props: { children: React.ReactNode }) {
    return <div aria-hidden="true" className="flex justify-center items-center size-11 mb-3.5 rounded-full bg-brand/10 text-brand">{props.children}</div>;
}

function TileText(props: { title: string, children: React.ReactNode }) {
    return (
        <>
            <h3 className="mb-1.5 text-xl font-[700] tracking-[-0.01em]">{props.title}</h3>
            <p className="text-neutral-600">{props.children}</p>
        </>
    );
}

// Purchase on 5 Nov with a card that closes on the 3rd and is due on the 10th: the November invoice already
// closed, so it goes to the one that closes on 3 Dec and is due on 10 Dec. A purchase ON the closing day goes to the next one.
const TIMELINE = [
    { icon: <ShoppingCart size={18} />, label: "Compra", date: "5 de nov.", delayMs: 100 },
    { icon: <Lock size={18} />, label: "Fatura fecha", date: "3 de dez.", delayMs: 800 },
    { icon: <CalendarDays size={18} />, label: "Fatura vence", date: "10 de dez.", delayMs: 1600 },
];

function InvoiceTile() {
    return (
        <Reveal as="article" className={`${TILE} md:col-span-2 lg:col-span-4`}>
            <TileIcon><CreditCard size={20} /></TileIcon>
            <TileText title="A fatura de cada cartão, no mês certo">
                Você diz quando o cartão fecha e vence. O Anotado calcula em qual fatura cada compra cai, e o mês mostra o que vence nele.
            </TileText>
            <div className="mt-6">
                <div className="relative pt-1.5">
                    <div aria-hidden="true" className="absolute left-[16.6%] right-[16.6%] top-[25px] h-[3px] rounded-full bg-neutral-100 overflow-hidden">
                        <div className="landing-tl-line h-full bg-brand origin-left" />
                    </div>
                    <ol aria-label="Exemplo: compra em 5 de novembro, a fatura fecha em 3 de dezembro e vence em 10 de dezembro" className="relative grid grid-cols-3 gap-2">
                        {TIMELINE.map((step, index) => (
                            <li key={step.label} className="landing-tl-node relative text-center" style={{ "--node-delay": `${step.delayMs}ms` } as React.CSSProperties}>
                                <div
                                    aria-hidden="true"
                                    className={`flex justify-center items-center size-10 mx-auto mb-2.5 rounded-full border-2 border-brand ${index === TIMELINE.length - 1 ? "bg-brand text-brand-cream" : "bg-white text-brand"}`}
                                >
                                    {step.icon}
                                </div>
                                <div className="text-[13px] text-neutral-600">{step.label}</div>
                                <div className="text-[15px] font-[700] whitespace-nowrap">{step.date}</div>
                            </li>
                        ))}
                    </ol>
                </div>
                <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2 mt-5 px-4 py-3.5 text-sm bg-neutral-100 rounded-2xl">
                    <span className="flex items-center gap-2 font-[600]"><CreditCard size={18} aria-hidden="true" className="text-brand" />Cartão da Ana •••• 4821</span>
                    <span>Fecha dia 3 · vence dia 10</span>
                </div>
                <ul className="grid gap-2 mt-3.5 text-sm text-neutral-600">
                    <li className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-4 py-2.5 border-1 border-slate-200 rounded-3xl">
                        <span>Compras até <b className="font-[600] text-ink">2 de dez.</b></span>
                        <span aria-hidden="true" className="font-[700] text-brand">→</span>
                        <span>fatura de <b className="font-[600] text-ink">10 de dez.</b></span>
                    </li>
                    <li className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-4 py-2.5 border-1 border-slate-200 rounded-3xl">
                        <span>Compras a partir de <b className="font-[600] text-ink">3 de dez.</b></span>
                        <span aria-hidden="true" className="font-[700] text-brand">→</span>
                        <span>fatura de <b className="font-[600] text-ink">10 de jan.</b></span>
                    </li>
                </ul>
            </div>
        </Reveal>
    );
}

function ChatTile() {
    return (
        <Reveal as="article" delayMs={100} className={`${TILE} md:row-span-2 lg:col-span-2`}>
            <TileIcon><MessageCircle size={20} /></TileIcon>
            <TileText title="Gastou? Manda mensagem">
                No WhatsApp ou no Telegram. O bot pergunta o que faltar, mostra um resumo e só salva quando você toca em Salvar.
            </TileText>
            <ChatDemo />
        </Reveal>
    );
}

const RECURRENCES = [
    { title: "Internet", cents: 11990, meta: "Todo mês · dia 5" },
    { title: "Material escolar (2/3)", cents: 98000, meta: "2 de 3 · falta 1", done: 2, total: 3 },
    { title: "Geladeira nova (4/10)", cents: 34990, meta: "4 de 10 · faltam 6", done: 4, total: 10 },
];

function RecurrencesTile() {
    return (
        <Reveal as="article" className={`${TILE} lg:col-span-2`}>
            <TileIcon><Repeat size={20} /></TileIcon>
            <TileText title="Contas fixas e parcelas">Cadastre uma vez. Cada mês já aparece sozinho, com a parcela da vez.</TileText>
            <ul className="grid gap-2.5 mt-5">
                {RECURRENCES.map((item, index) => (
                    <li key={item.title} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-3.5 py-3 text-sm border-1 border-slate-200 rounded-2xl">
                        <span className="min-w-0 font-[600] [overflow-wrap:anywhere]">{item.title}</span>
                        <span className="whitespace-nowrap tabular-nums">{money(item.cents)}</span>
                        <span className="col-span-2 flex items-center gap-2.5 text-[12.5px] text-neutral-600">
                            {item.total ?
                                <span aria-hidden="true" className="flex-1 max-w-30 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                                    <span
                                        className="landing-bar block h-full rounded-full bg-brand"
                                        style={{ width: `${item.done * 100 / item.total}%`, "--i": index, "--bar-delay": "200ms" } as React.CSSProperties}
                                    />
                                </span>
                                : null}
                            {item.meta}
                        </span>
                    </li>
                ))}
            </ul>
        </Reveal>
    );
}

// Tints that already have dark values in index.css.
const PEOPLE = [
    { initial: "A", name: "Ana", className: "bg-green-100 text-green-900" },
    { initial: "P", name: "Pedro", className: "bg-yellow-100 text-yellow-700" },
    { initial: "L", name: "Lia", className: "bg-blue-100 text-blue-700" },
    { initial: "M", name: "Marcos", className: "bg-red-100 text-red-900" },
];

function FamilyTile() {
    return (
        <Reveal as="article" delayMs={100} className={`${TILE} lg:col-span-2`}>
            <TileIcon><Users size={20} /></TileIcon>
            <TileText title="A família toda junta">Todo mundo anota e vê o mesmo mês. Admins cuidam de quem entra.</TileText>
            <div role="img" aria-label={`Exemplo de família com 4 pessoas: ${PEOPLE.map(person => person.name).join(", ")}`} className="flex items-center mt-4.5">
                {PEOPLE.map((person, index) => (
                    <span
                        key={person.name}
                        aria-hidden="true"
                        className={`flex justify-center items-center size-11 rounded-full border-3 border-white text-[15px] font-[700] ${index ? "-ml-2.5" : ""} ${person.className}`}
                    >
                        {person.initial}
                    </span>
                ))}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-[600] bg-neutral-100 rounded-full"><ShieldCheck size={13} aria-hidden="true" />Admin</span>
                <span className="inline-flex items-center px-2.5 py-1 text-xs font-[600] bg-neutral-100 rounded-full">Membro</span>
            </div>
            <div className="flex flex-wrap justify-between items-center gap-3 mt-4 px-3.5 py-3 text-[13px] text-neutral-600 border-1 border-dashed border-brand rounded-2xl">
                <span>Código de convite</span>
                <span className="px-2 font-mono text-base font-[600] tracking-[0.08em] text-brand bg-brand/10 rounded-lg">K7MZ-Q2PA</span>
            </div>
        </Reveal>
    );
}

const maxMonthCents = Math.max(...monthBars.flatMap(month => [month.incomeCents, month.expenseCents]));
const MONTHS_DESCRIPTION = `Entradas e despesas por mês: ${monthBars
    .map(month => `${month.longName}, entradas ${money(month.incomeCents)} e despesas ${money(month.expenseCents)}`).join("; ")}.`;

function MonthTile() {
    return (
        <Reveal as="article" delayMs={200} className={`${TILE} lg:col-span-3`}>
            <TileIcon><Wallet size={20} /></TileIcon>
            <TileText title="O mês inteiro de relance">Saldo, entradas e despesas, mês a mês, pelo vencimento.</TileText>
            <div role="img" aria-label={MONTHS_DESCRIPTION} className="mt-5">
                <div aria-hidden="true" className="grid grid-cols-3 items-end gap-3.5 h-[150px] px-1">
                    {monthBars.map((month, index) => (
                        <div key={month.name} className="flex justify-center items-end gap-1.5 h-full">
                            <span
                                className="landing-col w-5.5 rounded-t-lg rounded-b-sm bg-green-600"
                                style={{ height: `${month.incomeCents * 100 / maxMonthCents}%`, "--i": index * 2 } as React.CSSProperties}
                            />
                            <span
                                className="landing-col w-5.5 rounded-t-lg rounded-b-sm bg-red-500"
                                style={{ height: `${month.expenseCents * 100 / maxMonthCents}%`, "--i": index * 2 + 1 } as React.CSSProperties}
                            />
                        </div>
                    ))}
                </div>
                <div aria-hidden="true" className="grid grid-cols-3 gap-3.5 mt-2 text-center text-[12.5px] text-neutral-600">
                    {monthBars.map(month => <span key={month.name}>{month.name}</span>)}
                </div>
                <div aria-hidden="true" className="flex flex-wrap gap-3.5 mt-3 text-[13px] text-neutral-600">
                    <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-green-600" />Entradas (+)</span>
                    <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-red-500" />Despesas (−)</span>
                </div>
            </div>
        </Reveal>
    );
}

const EXTRAS = [
    { icon: <Smartphone size={20} />, title: "No celular e no computador", text: "Abre no navegador e dá para pôr na tela de início." },
    { icon: <Moon size={20} />, title: "Modo escuro", text: "Para conferir as contas à noite sem ofuscar." },
    { icon: <Download size={20} />, title: "Exportar para planilha", text: "Baixe o mês em CSV pelo computador." },
];

function ExtrasTile() {
    return (
        <Reveal className={`${TILE} grid gap-6 sm:grid-cols-3 md:grid-cols-1 lg:col-span-3 content-center`}>
            {EXTRAS.map(extra => (
                <div key={extra.title} className="flex items-start gap-3.5">
                    <div aria-hidden="true" className="flex justify-center items-center size-11 shrink-0 rounded-full bg-brand/10 text-brand">{extra.icon}</div>
                    <div>
                        <h3 className="mb-0.5 text-base font-[700]">{extra.title}</h3>
                        <p className="text-sm text-neutral-600">{extra.text}</p>
                    </div>
                </div>
            ))}
        </Reveal>
    );
}

// Bento grid. lg: 6 columns (invoice 4 + chat 2 over two rows; installments 2 + family 2; months 3 + extras 3).
// md: 2 columns. Phones: one column.
export function Features() {
    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6 lg:gap-5">
            <InvoiceTile />
            <ChatTile />
            <RecurrencesTile />
            <FamilyTile />
            <MonthTile />
            <ExtrasTile />
        </div>
    );
}

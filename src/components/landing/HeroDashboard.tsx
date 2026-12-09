import { CreditCard, Download, MessageCircle, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useCountUp } from "../../hooks/useCountUp";
import { useInView } from "../../hooks/useInView";
import { useMotionAllowed } from "../../hooks/useMotionAllowed";
import { formatShare } from "../../utils";
import {
    balanceCents, categoryRows, categoryTotalCents, dashboardDescription, expenseCents, incomeCents, invoiceRows,
    methodRows, methodTotalCents, money, SAMPLE_MONTH_LONG, SAMPLE_MONTH_NAME, shortDay
} from "./sampleMonth";

const CHAT_DESCRIPTION = "Ao lado, o bot do Anotado recebe a mensagem “mercado 45,90 débito” e pede para conferir antes de salvar.";

// A KPI amount that counts up in cents. The final text sits invisible in the same grid cell, so the box has its
// final width from the start: no layout shift while the digits change.
function CountingMoney(props: { cents: number, start: boolean, enabled: boolean }) {
    const cents = useCountUp(props.cents, { start: props.start, enabled: props.enabled, delayMs: 350 });
    return (
        <span className="inline-grid whitespace-nowrap tabular-nums">
            <span className="invisible col-start-1 row-start-1">{money(props.cents)}</span>
            <span className="col-start-1 row-start-1">{money(cents)}</span>
        </span>
    );
}

function Kpi(props: { icon: React.ReactNode, label: string, cents: number, start: boolean, enabled: boolean, className?: string }) {
    return (
        <div className={`min-w-0 p-3 md:p-3.5 bg-white border-1 border-slate-200 rounded-xl ${props.className ?? ""}`}>
            {props.icon}
            <div className="mt-2 text-[11px] text-neutral-600">{props.label}</div>
            <div className="text-base sm:text-lg xl:text-xl font-[600]">
                <CountingMoney cents={props.cents} start={props.start} enabled={props.enabled} />
            </div>
        </div>
    );
}

// Same shape as the Dashboard's BarListRow: name and amount, then the bar with the share at its end.
function BarRow(props: { name: string, cents: number, totalCents: number, index: number, color?: string, children?: React.ReactNode }) {
    // Display only (a width); the money is the formatted text.
    const width = props.totalCents > 0 ? props.cents * 100 / props.totalCents : 0;
    return (
        <li>
            <div className="flex flex-col gap-1 py-1">
                <div className="flex justify-between items-center gap-2 text-[11.5px]">
                    <span className="flex items-center gap-1.5 min-w-0">
                        {props.color ? <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: props.color }} /> : null}
                        <span className="truncate">{props.name}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums font-[600]">{money(props.cents)}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                        <div
                            className={`landing-bar h-full rounded-full ${props.color ? "" : "bg-brand"}`}
                            style={{ width: `${width}%`, backgroundColor: props.color, "--i": props.index } as React.CSSProperties}
                        />
                    </div>
                    <span className="shrink-0 w-10 text-right whitespace-nowrap tabular-nums text-[10px] text-neutral-600">{formatShare(props.cents, props.totalCents)}</span>
                </div>
            </div>
            {props.children}
        </li>
    );
}

function PanelHeader(props: { title: string, description: string }) {
    return (
        <div className="flex flex-col mb-1.5 min-w-0">
            <span className="text-[13px] font-[700]">{props.title}</span>
            <span className="text-[10.5px] text-neutral-600">{props.description}</span>
        </div>
    );
}

function BotChip() {
    return (
        <div aria-hidden="true" className="landing-chip relative z-10 w-[min(310px,88%)] -mt-4 -mb-10 mr-2.5 ml-auto p-3 bg-white text-ink text-[13px] border-1 border-slate-200 rounded-2xl shadow-2xl shadow-black/25 lg:absolute lg:-left-10 lg:-bottom-40 lg:m-0">
            <div className="flex items-center gap-2 mb-2 text-xs text-neutral-600">
                <MessageCircle size={14} className="text-brand" />
                Bot do Anotado · agora
            </div>
            <div className="landing-chip-1 w-fit max-w-[88%] ml-auto mb-1.5 px-3 py-2 rounded-2xl rounded-br-sm bg-brand text-brand-cream">mercado 45,90 débito</div>
            <div className="relative">
                <div className="landing-chip-2 max-w-[92%] px-3 py-2 rounded-2xl rounded-bl-sm bg-neutral-100 leading-snug">
                    <b className="font-[700]">Confere?</b>
                    <br />
                    Mercado · <span className="whitespace-nowrap tabular-nums">{money(4590)}</span> · Débito
                    <div className="flex gap-1.5 mt-2">
                        <span className="landing-press relative flex-1 py-1.5 text-center text-xs font-[600] text-brand bg-white border-1 border-brand rounded-full">Salvar</span>
                        <span className="flex-1 py-1.5 text-center text-xs font-[600] bg-white border-1 border-slate-200 rounded-full">Cancelar</span>
                    </div>
                </div>
                <div className="landing-chip-typing absolute left-0 top-0 flex gap-1 px-3.5 py-3 rounded-2xl bg-neutral-100">
                    <i className="size-1.5 rounded-full bg-neutral-500" />
                    <i className="size-1.5 rounded-full bg-neutral-500" />
                    <i className="size-1.5 rounded-full bg-neutral-500" />
                </div>
            </div>
        </div>
    );
}

// The hero picture: today's Dashboard redrawn with sample data (sampleMonth.ts), not the real components
// (those need login, queries and the month context). Decorative: screen readers get the aria-label instead.
export function HeroDashboard() {
    const motion = useMotionAllowed();
    const [ref, inView] = useInView<HTMLElement>({ threshold: 0.1 });

    return (
        <figure
            ref={ref}
            data-reveal=""
            data-in={inView ? "" : undefined}
            style={{ "--delay": "150ms" } as React.CSSProperties}
            role="img"
            aria-label={`${dashboardDescription} ${CHAT_DESCRIPTION}`}
            className="relative m-0 min-w-0"
        >
            <div aria-hidden="true" className="bg-white text-ink border-1 border-slate-200 rounded-[20px] overflow-hidden shadow-2xl shadow-black/30">
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-neutral-100 border-b-1 border-slate-200">
                    <span className="flex gap-1.5">
                        <i className="size-2.5 rounded-full bg-slate-200" />
                        <i className="size-2.5 rounded-full bg-slate-200" />
                        <i className="size-2.5 rounded-full bg-slate-200" />
                    </span>
                    <span className="flex-1 max-w-64 mx-auto px-3 py-0.5 text-center text-xs text-neutral-600 bg-white border-1 border-slate-200 rounded-full">anotado.digital</span>
                </div>

                <div className="p-3.5 md:p-5 bg-slate-50">
                    <div className="flex justify-between items-end gap-3 mb-3">
                        <div className="flex flex-col min-w-0">
                            <span className="text-lg md:text-xl font-[600]">Bom dia, Ana</span>
                            <span className="text-[11px] text-neutral-600">{`Este é o seu retrato financeiro em ${SAMPLE_MONTH_LONG}.`}</span>
                        </div>
                        <span className="hidden sm:flex items-center gap-1.5 shrink-0 px-3 py-1.5 text-[11px] font-[500] text-brand bg-white border-1 border-brand/40 rounded-full">
                            <Download size={12} />
                            Exportar relatório
                        </span>
                    </div>

                    {/* Phones: Saldo full width, Entradas | Despesas side by side (like the app) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <Kpi
                            className="col-span-2 sm:col-span-1"
                            icon={<div className="flex justify-center items-center size-7 rounded-full bg-brand/10"><Wallet size={14} className="text-brand" /></div>}
                            label="Saldo do mês"
                            cents={balanceCents}
                            start={inView}
                            enabled={motion}
                        />
                        <Kpi
                            icon={<div className="flex justify-center items-center size-7 rounded-full bg-green-100"><TrendingUp size={14} className="text-green-900" /></div>}
                            label="Entradas"
                            cents={incomeCents}
                            start={inView}
                            enabled={motion}
                        />
                        <Kpi
                            icon={<div className="flex justify-center items-center size-7 rounded-full bg-red-100"><TrendingDown size={14} className="text-red-900" /></div>}
                            label="Despesas"
                            cents={expenseCents}
                            start={inView}
                            enabled={motion}
                        />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5 mt-2.5">
                        <div className="min-w-0 p-3 md:p-3.5 bg-white border-1 border-slate-200 rounded-xl">
                            <PanelHeader title="Despesas por categoria" description={`Distribuição dos gastos de ${SAMPLE_MONTH_NAME}`} />
                            <ul>
                                {categoryRows.map((row, index) => (
                                    <BarRow key={row.key} name={row.title} cents={row.cents} totalCents={categoryTotalCents} index={index} color={`#${row.color}`} />
                                ))}
                            </ul>
                            <div className="flex justify-between items-center gap-2 mt-1.5 pt-2 border-t-1 border-slate-200 text-[11.5px]">
                                <span className="text-neutral-600">Total</span>
                                <span className="whitespace-nowrap tabular-nums font-[700]">{money(categoryTotalCents)}</span>
                            </div>
                        </div>

                        {/* Phones: hidden, the hero would get too tall (the aria-label still lists it) */}
                        <div className="hidden sm:block min-w-0 p-3 md:p-3.5 bg-white border-1 border-slate-200 rounded-xl">
                            <PanelHeader title="Formas de pagamento" description={`Despesas de ${SAMPLE_MONTH_NAME}, pela data de vencimento`} />
                            <ul>
                                {methodRows.map((row, index) => (
                                    <BarRow key={row.method} name={row.label} cents={row.cents} totalCents={methodTotalCents} index={index + 1}>
                                        {row.method === "CREDIT" ?
                                            <ul className="mb-1 ml-1.5 pl-2.5 border-l-2 border-slate-200">
                                                {invoiceRows.map(invoice => (
                                                    <li key={invoice.key} className="flex flex-col py-0.5">
                                                        <span className="flex items-center gap-1 min-w-0 text-[11px] font-[500]">
                                                            <CreditCard size={11} className="shrink-0" />
                                                            <span className="truncate">{invoice.title}</span>
                                                            <span className="shrink-0 whitespace-nowrap">{`•••• ${invoice.lastFourDigits}`}</span>
                                                        </span>
                                                        <span className="flex flex-wrap justify-between gap-x-2 text-[10.5px]">
                                                            <span className="text-neutral-600">Vencimento em <span className="whitespace-nowrap">{shortDay(invoice.dueDate)}</span></span>
                                                            <span className="whitespace-nowrap tabular-nums font-[600]">{money(invoice.cents)}</span>
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                            : null}
                                    </BarRow>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
            <BotChip />
        </figure>
    );
}

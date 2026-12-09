import { useEffect, useState } from "react";
import { Banknote, CalendarDays, CircleCheck, CreditCard, ReceiptText, Tag } from "lucide-react";
import { useInView } from "../../hooks/useInView";
import { useMotionAllowed } from "../../hooks/useMotionAllowed";
import { money, SAMPLE_CARDS } from "./sampleMonth";
import { cardLabel } from "../../api/types/card";

// The real bot flow (backend conversation.service.ts): message -> "Qual cartão?" -> "Qual categoria?" ->
// "Confere?" with the invoice date -> Salvar -> "Anotado!". Bought on 9 Dec with Ana's card (closes on the 3rd,
// due on the 10th): the purchase is after the closing day, so it goes to the invoice due on 10 Jan 2027.
const UBER_CENTS = 2350;
const [ANA_CARD, HOUSE_CARD] = SAMPLE_CARDS.map(cardLabel);

const CHAT_DESCRIPTION = `Conversa de exemplo com o bot do Anotado: a pessoa manda “uber 23,50 crédito”, escolhe o ${ANA_CARD} `
    + "e a categoria Transporte, confere o resumo com a data, o cartão e a fatura de 10/01/2027 e toca em Salvar. O bot responde: Anotado!";

function Choices(props: { items: string[], highlight?: string }) {
    return (
        <div className="flex flex-wrap gap-1.5 mt-2">
            {props.items.map(item => (
                <span
                    key={item}
                    className={`px-3 py-1.5 text-xs font-[600] bg-white border-1 rounded-full ${item === props.highlight ? "border-brand text-brand" : "border-slate-200"}`}
                >
                    {item}
                </span>
            ))}
        </div>
    );
}

function SummaryLine(props: { icon: React.ReactNode, children: React.ReactNode }) {
    return <span className="flex items-center gap-1.5 [&>svg]:shrink-0 [&>svg]:text-neutral-600">{props.icon}<span className="min-w-0">{props.children}</span></span>;
}

type Message = { from: "me" | "bot", content: React.ReactNode };

const head = <><b className="font-[700]">Uber</b>: <span className="whitespace-nowrap tabular-nums">{money(UBER_CENTS)}</span></>;

const MESSAGES: Message[] = [
    { from: "me", content: "uber 23,50 crédito" },
    { from: "bot", content: <>{head}<br />Qual cartão?<Choices items={[ANA_CARD, HOUSE_CARD]} /></> },
    { from: "me", content: ANA_CARD },
    { from: "bot", content: <>{head}<br />Qual categoria?<Choices items={["Transporte", "Mercado", "Lazer"]} /></> },
    { from: "me", content: "Transporte" },
    {
        from: "bot",
        content: (
            <span className="flex flex-col gap-0.5">
                <span>Confere?</span>
                <b className="mt-1 font-[700]">Uber</b>
                <SummaryLine icon={<Banknote size={14} />}><span className="tabular-nums">{money(UBER_CENTS)}</span></SummaryLine>
                <SummaryLine icon={<CalendarDays size={14} />}>09/12/2026</SummaryLine>
                <SummaryLine icon={<CreditCard size={14} />}>{`Crédito · ${ANA_CARD}`}</SummaryLine>
                <SummaryLine icon={<ReceiptText size={14} />}>Fatura de 10/01/2027</SummaryLine>
                <SummaryLine icon={<Tag size={14} />}>Transporte</SummaryLine>
                <Choices items={["Salvar", "Cancelar"]} highlight="Salvar" />
            </span>
        )
    },
    { from: "me", content: "Salvar" },
    {
        from: "bot",
        content: (
            <span className="flex items-center gap-1.5">
                <CircleCheck size={15} className="shrink-0 text-green-700" />
                <span><b className="font-[700]">Anotado!</b> Uber: <span className="whitespace-nowrap tabular-nums">{money(UBER_CENTS)}</span></span>
            </span>
        )
    },
];

// Plays once when it scrolls into view: each bot answer comes after "typing" dots. Every message keeps its
// space while hidden (opacity), so the tile never changes height. No motion: the whole conversation at once.
export function ChatDemo() {
    const motion = useMotionAllowed();
    const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3 });
    const [shown, setShown] = useState(0);
    const [typingAt, setTypingAt] = useState<number | null>(null);

    useEffect(() => {
        if (!motion || !inView) return;

        const timers: ReturnType<typeof setTimeout>[] = [];
        let at = 300;
        MESSAGES.forEach((message, index) => {
            if (message.from === "bot") {
                timers.push(setTimeout(() => setTypingAt(index), at));
                at += 900;
            } else {
                at += 650;
            }
            timers.push(setTimeout(() => {
                setTypingAt(null);
                setShown(index + 1);
            }, at));
            at += 250;
        });

        return () => timers.forEach(clearTimeout);
    }, [motion, inView]);

    const visibleCount = motion ? shown : MESSAGES.length;

    return (
        <div ref={ref} role="img" aria-label={CHAT_DESCRIPTION} className="mt-5">
            <div aria-hidden="true" className="flex flex-col gap-2 text-[13px] leading-snug">
                {MESSAGES.map((message, index) => (
                    <div key={index} className="relative">
                        <div
                            data-shown={index < visibleCount ? "" : undefined}
                            className={message.from === "me"
                                ? "landing-msg w-fit max-w-[88%] ml-auto px-3 py-2 rounded-2xl rounded-br-sm bg-brand text-brand-cream break-words"
                                : "landing-msg max-w-[94%] px-3 py-2 rounded-2xl rounded-bl-sm bg-neutral-100 break-words"}
                        >
                            {message.content}
                        </div>
                        {motion && typingAt === index ?
                            <div className="landing-typing absolute left-0 top-0 flex gap-1 px-3.5 py-3 rounded-2xl bg-neutral-100">
                                <i className="size-1.5 rounded-full bg-neutral-500" />
                                <i className="size-1.5 rounded-full bg-neutral-500" />
                                <i className="size-1.5 rounded-full bg-neutral-500" />
                            </div>
                            : null}
                    </div>
                ))}
            </div>
        </div>
    );
}

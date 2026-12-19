import { useEffect } from "react";
import { Link } from "react-router";
import { ArrowRight, ChevronDown, Lock, Users } from "lucide-react";
import "../components/landing/landing.css";
import { HeroDashboard } from "../components/landing/HeroDashboard";
import { Features } from "../components/landing/Features";
import { Reveal } from "../components/landing/Reveal";
import { useInView } from "../hooks/useInView";
import { prefersReducedMotion, useMotionAllowed } from "../hooks/useMotionAllowed";

// Links look like the app's buttons (rounded-full) but stay real <Link>s. Big: 48px tall on phones, 44px from md.
// Small (header): 44px everywhere.
// No display class here: some uses are hidden on phones ("hidden lg:inline-flex"), so each use adds its own.
const BUTTON = "items-center justify-center gap-2 rounded-full font-[600] whitespace-nowrap transition-[transform,background-color] hover:-translate-y-px motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-3";
const BIG = "min-h-12 md:min-h-11 px-6 text-base";
const SMALL = "min-h-11 px-4.5 text-[15px]";
// On the teal hero: cream fill, cream focus ring.
const HERO_FILLED = `${BUTTON} bg-hero-ink text-hero shadow-lg shadow-black/25 focus-visible:outline-hero-ink`;
const HERO_LINED = `${BUTTON} border-1 border-hero-ink/55 text-hero-ink hover:bg-hero-ink/10 focus-visible:outline-hero-ink`;
const HERO_PRIMARY = `inline-flex ${HERO_FILLED} ${BIG}`;
const HERO_OUTLINE = `inline-flex ${HERO_LINED} ${BIG}`;
const HERO_LINK = "items-center min-h-11 px-3.5 rounded-full text-[15px] font-[500] text-hero-muted hover:text-hero-ink hover:bg-hero-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-ink";

const WRAP = "w-full max-w-[1200px] mx-auto px-5 md:px-10";
// Bottom padding only: the sections follow each other; the first one adds its own top padding.
const SECTION = "pb-18 md:pb-26 scroll-mt-4 outline-none";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const SECTIONS = [
    { id: "como-funciona", label: "Como funciona" },
    { id: "recursos", label: "Recursos" },
    { id: "duvidas", label: "Dúvidas" },
];

// Menu links scroll to their section (smoothly unless reduced motion) and move focus there, so the next Tab
// continues from the section. The hash goes into the URL without a new history entry.
function scrollToSection(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    event.preventDefault();
    section.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    section.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, "", `#${id}`);
}

function SectionLink(props: { id: string, className: string, children: React.ReactNode }) {
    return <a href={`#${props.id}`} onClick={(event) => scrollToSection(event, props.id)} className={props.className}>{props.children}</a>;
}

function Logo(props: { onHero?: boolean }) {
    return (
        <Link
            to="/"
            aria-label="Anotado, página inicial"
            className={`inline-flex items-center gap-2.5 min-h-11 rounded-xl text-[19px] font-[700] ${props.onHero ? "text-hero-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-ink" : `text-ink ${FOCUS}`}`}
        >
            <img src="/icons/icon-192.png" alt="" className="size-9 rounded-lg" />
            Anotado
        </Link>
    );
}

function SectionHead(props: { eyebrow: string, id: string, title: string, children?: React.ReactNode }) {
    return (
        <Reveal className="mb-10">
            <p className="mb-2 text-sm font-[600] tracking-[0.02em] text-brand">{props.eyebrow}</p>
            <h2 id={props.id} className="mb-3 text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.12] tracking-[-0.02em] font-[700] text-balance">{props.title}</h2>
            {props.children ? <p className="max-w-[38em] text-[17px] text-neutral-600">{props.children}</p> : null}
        </Reveal>
    );
}

const STEPS = [
    {
        title: "Crie a família",
        text: <>Faça sua conta e chame quem divide as contas com um código de convite, como <span className="px-2 font-mono font-[600] tracking-[0.08em] text-brand bg-brand/10 rounded-lg whitespace-nowrap">K7MZ-Q2PA</span>.</>
    },
    { title: "Cadastre os cartões", text: "Só o nome, o dia em que a fatura fecha e o dia em que vence. Os 4 últimos dígitos, se quiser." },
    { title: "Anote os gastos", text: "No app ou por mensagem. O Anotado coloca cada compra no mês e na fatura certos." },
];

const FAQ = [
    {
        question: "Vocês guardam o número do meu cartão?",
        answer: "Não. Do cartão, o Anotado guarda só um nome, os dias de fechamento e vencimento e, se você quiser, os 4 últimos dígitos. Nunca o número completo, o código de segurança ou a validade."
    },
    { question: "É grátis mesmo?", answer: "Sim. Você cria a conta, chama a família e usa tudo, sem pagar nada." },
    { question: "O Anotado se conecta ao meu banco?", answer: "Não. Você anota os gastos, pelo app ou por mensagem. Nada é puxado da sua conta no banco." },
    {
        question: "Como funciona o bot de mensagem?",
        answer: "Conecte seu WhatsApp ou Telegram nas configurações. Mande algo como “mercado 45,90”. O bot pergunta o que faltar, mostra um resumo e só salva quando você toca em Salvar."
    },
    { question: "Quem da família vê os lançamentos?", answer: "Todas as pessoas da família veem os mesmos lançamentos. Só entra quem recebe o código de convite." },
];

// Public home page (/). Logged-in people never see it: the route loader sends them to /dashboard.
export default function LandingPage() {
    const motion = useMotionAllowed();
    // The hero background loops: it runs only while the hero is on screen.
    const [heroRef, heroInView] = useInView<HTMLDivElement>({ once: false, threshold: 0 });

    // Opened with a hash (e.g. /#duvidas): the sections exist only after this render, so scroll here.
    useEffect(() => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    }, []);

    return (
        <div className={`relative min-h-screen bg-slate-50 text-ink overflow-x-clip ${motion ? "landing-motion" : ""}`}>
            <a
                href="#conteudo"
                className="sr-only focus:not-sr-only focus:fixed focus:z-999 focus:top-3 focus:left-3 focus:px-4 focus:py-3 focus:rounded-full focus:bg-white focus:text-ink focus:text-sm focus:font-[600] focus:outline-2 focus:outline-offset-2 focus:outline-brand"
            >
                Pular para o conteúdo
            </a>

            <header className="absolute inset-x-0 top-0 z-20">
                <div className={`${WRAP} flex justify-between items-center gap-3 h-19`}>
                    <Logo onHero />
                    <nav aria-label="Principal" className="flex items-center gap-1">
                        {SECTIONS.map(section => (
                            <SectionLink key={section.id} id={section.id} className={`hidden lg:inline-flex ${HERO_LINK}`}>{section.label}</SectionLink>
                        ))}
                        <Link to="/login" className={`inline-flex ${HERO_LINED} ${SMALL} lg:ml-1`}>Entrar</Link>
                        <Link to="/register" className={`${HERO_FILLED} ${SMALL} hidden lg:inline-flex ml-1`}>Criar conta grátis</Link>
                    </nav>
                </div>
            </header>

            <main id="conteudo" tabIndex={-1} className="outline-none">
                <div ref={heroRef} data-paused={heroInView ? undefined : ""} className="relative isolate pt-30 pb-22 lg:pb-52 bg-hero text-hero-ink">
                    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
                        <div className="landing-glow absolute -inset-[20%]" />
                    </div>
                    <div className={`${WRAP} grid lg:grid-cols-[5fr_7fr] items-center gap-10 lg:gap-12`}>
                        <Reveal className="min-w-0 pb-2">
                            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-[500] bg-hero-ink/10 border-1 border-hero-ink/20 rounded-full">
                                <Users size={16} aria-hidden="true" />
                                Grátis, para a família toda
                            </span>
                            <h1 className="my-4.5 text-[clamp(2.375rem,6vw,3.75rem)] leading-[1.04] tracking-[-0.025em] font-[700] text-balance">
                                O dinheiro da família, <span className="text-hero-accent">anotado</span> e claro.
                            </h1>
                            <p className="max-w-[34em] mb-7 text-lg text-hero-muted">
                                Despesas, entradas, parcelas e a fatura de cada cartão em um só lugar. Anote pelo app ou mande uma mensagem no WhatsApp ou no Telegram.
                            </p>
                            <div className="flex flex-wrap gap-3 [&>a]:flex-auto min-[520px]:[&>a]:flex-none">
                                <Link to="/register" className={HERO_PRIMARY}>Criar conta grátis<ArrowRight size={20} aria-hidden="true" /></Link>
                                <Link to="/login" className={HERO_OUTLINE}>Já tenho conta</Link>
                            </div>
                            <p className="flex items-center gap-2 mt-4 text-sm text-hero-muted">
                                <Lock size={16} aria-hidden="true" className="shrink-0" />
                                Do cartão, só os 4 últimos dígitos. Nunca o número completo.
                            </p>
                        </Reveal>

                        <HeroDashboard />
                    </div>
                </div>

                <section id="como-funciona" tabIndex={-1} aria-labelledby="h-como" className={`${SECTION} pt-18 md:pt-26`}>
                    <div className={WRAP}>
                        <SectionHead eyebrow="Como funciona" id="h-como" title="Três passos e a família está organizada">
                            Sem planilha e sem conta de cabeça. Cada um anota o que gastou e todo mundo vê o mesmo mês.
                        </SectionHead>
                        <ol className="grid gap-4 lg:grid-cols-3 lg:gap-6">
                            {STEPS.map((step, index) => (
                                <Reveal as="li" key={step.title} delayMs={index * 120} className="p-6 bg-white border-1 border-slate-200 rounded-3xl">
                                    <div aria-hidden="true" className="grid place-items-center size-10 mb-4 rounded-full bg-brand text-brand-cream font-[700]">{index + 1}</div>
                                    <h3 className="mb-1.5 text-[19px] font-[700]">{step.title}</h3>
                                    <p className="text-neutral-600">{step.text}</p>
                                </Reveal>
                            ))}
                        </ol>
                    </div>
                </section>

                <section id="recursos" tabIndex={-1} aria-labelledby="h-recursos" className={SECTION}>
                    <div className={WRAP}>
                        <SectionHead eyebrow="Recursos" id="h-recursos" title="Tudo o que a família precisa ver, nada a mais" />
                        <Features />
                    </div>
                </section>

                <section id="duvidas" tabIndex={-1} aria-labelledby="h-duvidas" className={SECTION}>
                    <div className={WRAP}>
                        <SectionHead eyebrow="Dúvidas" id="h-duvidas" title="Perguntas comuns" />
                        {/* Native <details>: works with the keyboard and without JS. */}
                        <Reveal className="max-w-[820px]">
                            {FAQ.map((item, index) => (
                                <details key={item.question} open={index === 0} className="group border-b-1 border-slate-200">
                                    <summary className={`flex justify-between items-center gap-4 min-h-14 px-1 py-5 rounded-xl text-[17px] font-[600] cursor-pointer list-none [&::-webkit-details-marker]:hidden ${FOCUS}`}>
                                        {item.question}
                                        <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-neutral-600 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                                    </summary>
                                    <p className="max-w-[42em] px-1 pb-5 text-neutral-600">{item.answer}</p>
                                </details>
                            ))}
                        </Reveal>
                    </div>
                </section>

                <section aria-labelledby="h-final" className={SECTION}>
                    <div className={WRAP}>
                        <Reveal className="relative isolate overflow-hidden px-6 py-12 md:px-12 md:py-18 text-center bg-hero text-hero-ink rounded-[32px]">
                            <div aria-hidden="true" className="landing-final-glow absolute inset-0 -z-10" />
                            <h2 id="h-final" className="mb-3 text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.12] tracking-[-0.02em] font-[700] text-balance">Comece pelo mês de hoje</h2>
                            <p className="max-w-[30em] mx-auto mb-6 text-hero-muted">Leva poucos minutos para criar a família e anotar o primeiro gasto.</p>
                            <div className="flex flex-wrap justify-center gap-3 [&>a]:flex-auto min-[520px]:[&>a]:flex-none">
                                <Link to="/register" className={HERO_PRIMARY}>Criar conta grátis</Link>
                                <Link to="/login" className={HERO_OUTLINE}>Entrar</Link>
                            </div>
                        </Reveal>
                    </div>
                </section>
            </main>

            <footer className="pb-12 text-sm text-neutral-600">
                <div className={`${WRAP}`}>
                    <div className="flex flex-wrap justify-between items-center gap-x-8 gap-y-4 pt-7 border-t-1 border-slate-200">
                        <Logo />
                        <nav aria-label="Rodapé" className="flex flex-wrap gap-1">
                            <SectionLink id="como-funciona" className={`inline-flex items-center min-h-11 px-3 rounded-full hover:text-ink hover:bg-neutral-100 ${FOCUS}`}>Como funciona</SectionLink>
                            <SectionLink id="duvidas" className={`inline-flex items-center min-h-11 px-3 rounded-full hover:text-ink hover:bg-neutral-100 ${FOCUS}`}>Dúvidas</SectionLink>
                            <Link to="/login" className={`inline-flex items-center min-h-11 px-3 rounded-full hover:text-ink hover:bg-neutral-100 ${FOCUS}`}>Entrar</Link>
                            <Link to="/register" className={`inline-flex items-center min-h-11 px-3 rounded-full hover:text-ink hover:bg-neutral-100 ${FOCUS}`}>Criar conta</Link>
                            <Link to="/privacidade" className={`inline-flex items-center min-h-11 px-3 rounded-full hover:text-ink hover:bg-neutral-100 ${FOCUS}`}>Privacidade</Link>
                        </nav>
                        <span>anotado.digital · Feito para famílias brasileiras</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}

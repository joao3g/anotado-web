import { useEffect } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const EMAIL = "feedback@anotado.digital";

function Mail() {
    return <a href={`mailto:${EMAIL}`} className={`text-brand underline break-words rounded-sm ${FOCUS}`}>{EMAIL}</a>;
}

function Section(props: { id: string; title: string; anchor?: string; children: ReactNode }) {
    return (
        <section id={props.anchor} aria-labelledby={props.id} className={`mt-10 ${props.anchor ? "scroll-mt-6" : ""}`}>
            <h2 id={props.id} className="text-xl font-[700] mb-3">{props.title}</h2>
            <div className="text-[16px] leading-7 text-ink break-words">{props.children}</div>
        </section>
    );
}

function Sub(props: { children: ReactNode }) {
    return <h3 className="text-base font-[600] mt-5 mb-1.5">{props.children}</h3>;
}

const UL = "list-disc pl-5 space-y-1.5";

export default function PrivacyPage() {
    useEffect(() => {
        // Restore the previous title on leave: pages without their own title (e.g. Landing) keep the index.html one.
        const previousTitle = document.title;
        document.title = "Política de Privacidade · Anotado";
        // Opened with a hash (e.g. /privacidade#exclusao): the sections exist only after this render, so scroll here.
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
        return () => {
            document.title = previousTitle;
        };
    }, []);

    return (
        <div className="min-h-screen bg-slate-50 text-ink">
            <header className="w-full max-w-[1200px] mx-auto px-5 md:px-10 h-19 flex items-center justify-between">
                <Link
                    to="/"
                    aria-label="Anotado, página inicial"
                    className={`inline-flex items-center gap-2.5 min-h-11 rounded-xl text-[19px] font-[700] text-ink ${FOCUS}`}
                >
                    <img src="/icons/icon-192.png" alt="" className="size-9 rounded-lg" />
                    Anotado
                </Link>
                <Link to="/" className={`inline-flex items-center min-h-11 px-3 rounded-full text-sm text-neutral-600 hover:text-ink hover:bg-neutral-100 ${FOCUS}`}>
                    Voltar ao início
                </Link>
            </header>

            <main id="conteudo">
                <article className="max-w-3xl mx-auto px-5 md:px-10 pt-6 pb-20">
                    <h1 className="text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.12] tracking-[-0.02em] font-[700] text-balance">Política de Privacidade</h1>
                    <p className="mt-2 text-sm text-neutral-600">Última atualização: 20 de dezembro de 2026</p>
                    <p className="mt-4 text-[17px]">
                        Esta política explica quais dados o Anotado guarda, para que usa, com quem compartilha e como você pode pedir a exclusão. Escrevemos de forma simples, sem juridiquês.
                    </p>

                    <Section id="s1" title="1. Quem é o responsável pelos seus dados">
                        <p>
                            O Anotado é um aplicativo de finanças para famílias, disponível em anotado.digital. O responsável pelo tratamento dos dados (o &quot;controlador&quot;, na Lei Geral de Proteção de Dados, a LGPD) é João Gabriel de Almeida Silva.
                        </p>
                        <p className="mt-4">Para qualquer assunto sobre privacidade, escreva para <Mail />.</p>
                    </Section>

                    <Section id="s2" title="2. Quais dados guardamos">
                        <Sub>Sua conta</Sub>
                        <ul className={UL}>
                            <li>Nome, nome de usuário e e-mail.</li>
                            <li>Senha: guardada só em formato embaralhado (hash). Nem nós conseguimos ler a sua senha.</li>
                            <li>Telefone e foto de perfil, se você quiser informar.</li>
                        </ul>

                        <Sub>Sua família</Sub>
                        <ul className={UL}>
                            <li>Nome da família, código de convite e quem faz parte dela.</li>
                            <li>O que vocês anotam: despesas, entradas, contas fixas, parcelas, categorias, valores, datas e formas de pagamento. Nas entradas, guardamos quem adicionou.</li>
                        </ul>

                        <Sub>Cartões</Sub>
                        <ul className={UL}>
                            <li>Nome do cartão, cor, dia em que a fatura fecha, dia em que vence e, se você quiser, os 4 últimos dígitos.</li>
                            <li>Nunca guardamos o número completo do cartão, o código de segurança nem a validade.</li>
                        </ul>

                        <Sub>Bots de mensagem (WhatsApp e Telegram)</Sub>
                        <ul className={UL}>
                            <li>Se você conectar um bot, guardamos o seu número do WhatsApp ou o seu identificador do Telegram.</li>
                            <li>O texto que você manda é lido para montar a despesa. Uma despesa em andamento fica guardada por até 10 minutos, até você salvar, cancelar ou ela expirar. O texto da conversa não é guardado.</li>
                            <li>Guardamos o identificador técnico de cada mensagem recebida por cerca de 30 dias, só para não registrar a mesma mensagem duas vezes.</li>
                        </ul>

                        <Sub>Conferir fatura</Sub>
                        <ul className={UL}>
                            <li>Quando você envia a fatura do cartão (PDF, CSV ou Excel), o arquivo é enviado para a Anthropic, que faz a leitura com inteligência artificial. O arquivo é usado só nessa comparação e não é salvo no Anotado.</li>
                        </ul>

                        <Sub>Mensagens de suporte</Sub>
                        <ul className={UL}>
                            <li>Se você mandar um relato de problema ou sugestão, guardamos a mensagem, a página do app em que você estava e o tipo de navegador.</li>
                        </ul>

                        <Sub>Segurança da conta</Sub>
                        <ul className={UL}>
                            <li>Os códigos enviados por e-mail (confirmação de cadastro e troca de senha) e os códigos de conexão dos bots são guardados só em formato embaralhado, valem uma vez e expiram.</li>
                        </ul>

                        <Sub>No seu navegador</Sub>
                        <ul className={UL}>
                            <li>O Anotado guarda no seu navegador o seu acesso (para você não precisar entrar toda vez) e a sua preferência de tema claro ou escuro.</li>
                            <li>Se você chegou por um link nosso (por exemplo, do Instagram), guardamos no navegador de onde veio o link e salvamos isso na sua conta ao se cadastrar, para sabermos quais divulgações funcionam.</li>
                            <li>Não usamos cookies de publicidade nem ferramentas de rastreamento ou análise de visitas.</li>
                        </ul>

                        <Sub>Registros técnicos</Sub>
                        <ul className={UL}>
                            <li>Como qualquer site, os servidores que hospedam o Anotado podem registrar dados técnicos de acesso, como o endereço IP e o horário, para segurança e funcionamento.</li>
                        </ul>
                    </Section>

                    <Section id="s3" title="3. Para que usamos os seus dados">
                        <ul className={UL}>
                            <li>Para o Anotado funcionar: criar a sua conta, mostrar os dados da sua família, colocar cada compra na fatura certa e responder pelos bots (LGPD, art. 7º, V: execução de contrato).</li>
                            <li>Para manter a conta segura: confirmar o e-mail, trocar a senha, evitar abusos e corrigir problemas (LGPD, art. 7º, IX: legítimo interesse).</li>
                            <li>Para responder quando você fala com a gente.</li>
                        </ul>
                        <p className="mt-4">Não vendemos seus dados. Não usamos seus dados para publicidade. O Anotado não se conecta ao seu banco.</p>
                    </Section>

                    <Section id="s4" title="4. Quem vê os dados da sua família">
                        <p>Todas as pessoas da família veem os mesmos lançamentos. Só entra na família quem recebe o código de convite.</p>
                    </Section>

                    <Section id="s5" title="5. Com quem compartilhamos">
                        <p>Usamos alguns serviços para o Anotado funcionar. Eles só recebem o necessário para fazer a sua parte:</p>
                        <ul className={`${UL} mt-4`}>
                            <li><b>Render</b>: hospedagem do site e do servidor.</li>
                            <li><b>Supabase</b>: banco de dados.</li>
                            <li><b>Resend</b>: envio de e-mails (confirmação de cadastro, troca de senha e avisos).</li>
                            <li><b>Meta (WhatsApp) e Telegram</b>: entrega das mensagens, se você conectar um bot.</li>
                            <li><b>Anthropic</b>: leitura da fatura no Conferir fatura.</li>
                            <li><b>Google Fonts</b>: o seu navegador baixa as fontes do site do Google, que recebe o seu endereço IP.</li>
                        </ul>
                        <p className="mt-4">Alguns desses serviços guardam dados fora do Brasil, por exemplo nos Estados Unidos.</p>
                        <p className="mt-4">Também podemos compartilhar dados se uma lei ou uma ordem judicial exigir.</p>
                    </Section>

                    <Section id="s6" title="6. Por quanto tempo guardamos">
                        <ul className={UL}>
                            <li>Os dados da conta e da família ficam guardados enquanto a conta existir.</li>
                            <li>Os códigos de e-mail e de conexão expiram em minutos ou horas. Os identificadores de mensagens dos bots são apagados depois de cerca de 30 dias.</li>
                            <li>Quando você pede a exclusão, apagamos os dados em até 15 dias. Cópias de segurança dos nossos provedores podem manter dados por um período curto depois disso, até serem substituídas.</li>
                        </ul>
                    </Section>

                    <Section id="s7" title="7. Seus direitos">
                        <p>Pela LGPD, você pode pedir:</p>
                        <ul className={`${UL} mt-4`}>
                            <li>confirmação de que tratamos seus dados e acesso a eles;</li>
                            <li>correção de dados errados (a maioria você mesmo corrige no app, em Configurações);</li>
                            <li>exclusão dos seus dados;</li>
                            <li>uma cópia dos seus dados (o relatório do mês pode ser exportado no Dashboard, e você pode pedir os demais por e-mail);</li>
                            <li>informação sobre com quem compartilhamos.</li>
                        </ul>
                        <p className="mt-4">
                            Para isso, escreva para <Mail />. Se não ficar satisfeito com a resposta, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
                        </p>
                    </Section>

                    <Section id="s8" anchor="exclusao" title="8. Como excluir sua conta e seus dados">
                        <ol className="list-decimal pl-5 space-y-1.5">
                            <li>Mande um e-mail para <Mail /> a partir do e-mail cadastrado na sua conta, com o assunto &quot;Excluir minha conta&quot; e o seu nome de usuário.</li>
                            <li>Podemos pedir uma confirmação, para ter certeza de que o pedido é seu.</li>
                            <li>Excluímos a sua conta e os seus dados pessoais em até 15 dias e avisamos por e-mail.</li>
                        </ol>
                        <p className="mt-4">Se outras pessoas continuarem na família, os lançamentos da família continuam disponíveis para elas. Se você for a última pessoa da família, os dados da família também são excluídos.</p>
                        <p className="mt-4">Para desligar só um bot, vá em Configurações &gt; Perfil &gt; Bots de mensagem no app, ou mande /desconectar no Telegram.</p>
                    </Section>

                    <Section id="s9" title="9. Segurança">
                        <p>O Anotado usa conexão segura (HTTPS), guarda senhas e códigos só em formato embaralhado e só mostra os dados de uma família para as pessoas dela. Nenhum sistema é 100% seguro: se acontecer um incidente que possa trazer risco para você, vamos avisar.</p>
                    </Section>

                    <Section id="s10" title="10. Mudanças nesta política">
                        <p>Se mudarmos esta política, atualizamos a data no topo. Se a mudança for importante, avisamos pelo app ou por e-mail.</p>
                    </Section>
                </article>
            </main>

            <footer className="pb-12 text-sm text-neutral-600">
                <div className="max-w-3xl mx-auto px-5 md:px-10">
                    <div className="flex flex-wrap justify-between items-center gap-x-8 gap-y-2 border-t-1 border-slate-200 pt-7">
                        <span>anotado.digital</span>
                        <a href={`mailto:${EMAIL}`} className={`text-brand underline break-words rounded-sm ${FOCUS}`}>{EMAIL}</a>
                    </div>
                </div>
            </footer>
        </div>
    );
}

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Clock, Copy, ExternalLink, MessageCircle, Send, Unlink } from 'lucide-react';
import { Button } from '../../components/Button';
import { SettingsCard } from './SettingsCard';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import ConfirmModal from '../../components/modals/DeleteConfirmModal';
import * as botsService from '../../api/services/bots.service';
import { getApiErrorMessage } from '../../api/services/client';
import type { BotChannel, BotLinkCode, BotsStatus } from '../../api/types/bots';
import { botsStatusQuery } from '../../queries/bots';
import { queryClient } from '../../queryClient';
import { useToast } from '../../hooks/useToast';
import { formatPhone } from '../../utils';

const LABEL: Record<BotChannel, string> = { telegram: "Telegram", whatsapp: "WhatsApp" };

// "5511999999999" -> "+55 (11) 99999-9999"
const formatBotNumber = (digits: string) => digits.startsWith("55") ? `+55 ${formatPhone(digits.slice(2))}` : `+${digits}`;

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// A link that looks like a Button (a <button> inside an <a> is invalid HTML). Opens the bot app in a new tab.
function LinkButton(props: { href: string, variant: "primary" | "outline", children: React.ReactNode }) {
    const look = props.variant === "primary"
        ? "text-brand-cream bg-brand hover:bg-brand/90 shadow-sm"
        : "text-brand bg-white border-1 border-brand/40 hover:bg-brand/10";
    return (
        <a
            href={props.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center justify-center gap-2 h-11 md:h-10 px-4 rounded-full text-sm font-[500] whitespace-nowrap w-full sm:w-max focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${look}`}
        >
            {props.children}
        </a>
    );
}

// The text to send, with a copy icon button on it (44px on phones).
function CodeBox(props: { text: string, onCopy: () => void }) {
    return (
        <div className="flex items-center gap-1 w-full sm:w-max max-w-full pl-4 pr-1 py-1 rounded-2xl bg-slate-50 border-1 border-slate-200">
            <span className="flex-1 min-w-0 font-mono text-base font-[700] tracking-wider select-all [overflow-wrap:anywhere]">{props.text}</span>
            <button
                type="button"
                aria-label="Copiar mensagem"
                title="Copiar mensagem"
                className="flex justify-center items-center size-11 md:size-9 shrink-0 rounded-full text-neutral-600 hover:text-ink hover:bg-neutral-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                onClick={props.onCopy}
            >
                <Copy size={16} aria-hidden="true" />
            </button>
        </div>
    );
}

// Status: icon + text, never color only.
function StatusBadge(props: { state: "connected" | "waiting" | "off" }) {
    const look = props.state === "connected" ? { cls: "bg-green-100 text-green-700", icon: <Check size={14} aria-hidden="true" />, text: "Conectado" }
        : props.state === "waiting" ? { cls: "bg-yellow-100 text-yellow-700", icon: <Clock size={14} aria-hidden="true" />, text: "Aguardando código" }
            : { cls: "bg-gray-100 text-gray-700", icon: null, text: "Não conectado" };
    return <span className={`inline-flex items-center gap-1 w-max rounded-full px-2 py-0.5 text-xs font-[600] ${look.cls}`}>{look.icon}{look.text}</span>;
}

// Numbered linking steps.
function Steps(props: { children: React.ReactNode[] }) {
    return (
        <ol className="flex flex-col gap-3">
            {props.children.map((step, index) => (
                <li key={index} className="flex gap-3 text-sm">
                    <span aria-hidden="true" className="flex justify-center items-center size-6 shrink-0 rounded-full bg-brand/10 text-brand text-xs font-[700]">{index + 1}</span>
                    <div className="flex flex-col gap-2 min-w-0 flex-1 pt-0.5">{step}</div>
                </li>
            ))}
        </ol>
    );
}

type ChannelSectionProps = {
    channel: BotChannel,
    status: BotsStatus,
    pending: BotLinkCode | null, // Code on screen for this channel
    creating: boolean,
    onConnect: () => void,
    onUnlink: () => void,
    onCopy: (text: string) => void
};

function ChannelSection(props: ChannelSectionProps) {
    const { channel, status, pending } = props;
    const isTelegram = channel === "telegram";
    const connected = status[channel].connected;
    const chatLink = isTelegram
        ? (status.telegram.botUsername ? `https://t.me/${status.telegram.botUsername}` : null)
        : (status.whatsapp.botNumber ? `https://wa.me/${status.whatsapp.botNumber}` : null);
    const botName = isTelegram
        ? (status.telegram.botUsername ? `@${status.telegram.botUsername}` : null)
        : (status.whatsapp.botNumber ? formatBotNumber(status.whatsapp.botNumber) : null);
    const showCode = !connected && pending && (isTelegram ? pending.telegram : pending.whatsapp);

    return (
        <div className="flex flex-col gap-4 pt-4 border-t-1 border-slate-200">
            <div className="flex items-center gap-3">
                <div aria-hidden="true" className={`flex justify-center items-center size-9 shrink-0 rounded-full ${isTelegram ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}>
                    {isTelegram ? <Send size={18} /> : <MessageCircle size={18} />}
                </div>
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <h3 className="text-sm font-[600]">{LABEL[channel]}</h3>
                    {connected && !isTelegram && status.whatsapp.lastDigits ?
                        <span className="text-xs text-neutral-600 truncate">Número terminado em {status.whatsapp.lastDigits}</span>
                        : null}
                </div>
                <StatusBadge state={connected ? "connected" : showCode ? "waiting" : "off"} />
            </div>

            {connected ?
                <div className="flex flex-col sm:flex-row gap-2">
                    {chatLink ?
                        <LinkButton href={chatLink} variant="outline">
                            <ExternalLink size={16} aria-hidden="true" />Abrir conversa
                        </LinkButton>
                        : null}
                    <button
                        type="button"
                        className="inline-flex items-center justify-center gap-2 h-11 md:h-10 px-4 rounded-full text-sm font-[500] text-red-600 hover:bg-red-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                        onClick={props.onUnlink}
                    >
                        <Unlink size={16} aria-hidden="true" />Desconectar
                    </button>
                </div>
                : showCode && pending && isTelegram && pending.telegram ?
                    <>
                        <Steps>
                            {[
                                <>
                                    <span>Abra o Telegram e toque em <b>Iniciar</b> (Start) na conversa com o bot.</span>
                                    <LinkButton href={pending.telegram.link} variant="primary"><ExternalLink size={16} aria-hidden="true" />Abrir Telegram</LinkButton>
                                </>,
                                <>
                                    <span>Não abriu? Mande esta mensagem para {botName ? <b>{botName}</b> : "o bot"}:</span>
                                    <CodeBox text={`/start ${pending.code}`} onCopy={() => props.onCopy(`/start ${pending.code}`)} />
                                </>,
                            ]}
                        </Steps>
                        <p className="text-xs text-neutral-600">Válido até {formatTime(pending.expiresAt)}. Esta tela atualiza sozinha quando o bot receber o código.</p>
                    </>
                    : showCode && pending && !isTelegram && pending.whatsapp ?
                        <>
                            <Steps>
                                {[
                                    <>
                                        <span>Copie esta mensagem:</span>
                                        <CodeBox text={pending.whatsapp.message} onCopy={() => props.onCopy(pending.whatsapp!.message)} />
                                    </>,
                                    <>
                                        <span>Envie para o bot{botName ? <> (<b>{botName}</b>)</> : null} pelo WhatsApp que você quer conectar.</span>
                                        {pending.whatsapp.link ?
                                            <LinkButton href={pending.whatsapp.link} variant="primary"><ExternalLink size={16} aria-hidden="true" />Abrir WhatsApp</LinkButton>
                                            : null}
                                    </>,
                                ]}
                            </Steps>
                            <p className="text-xs text-neutral-600">Válido até {formatTime(pending.expiresAt)}. Esta tela atualiza sozinha quando o bot receber o código.</p>
                        </>
                        :
                        <div className="w-full sm:w-max">
                            <Button variant="outline" type="button" onClick={props.onConnect} disabled={props.creating}>
                                {props.creating ? "Gerando código..." : `Conectar ${LABEL[channel]}`}
                            </Button>
                        </div>
            }
        </div>
    );
}

// Settings > Perfil: link Telegram and/or WhatsApp to the account, to add expenses by message.
// Each bot shows only when it is configured on the server; the card is hidden when none is.
// A failed load keeps the card, with "Tentar novamente" (hiding it would look like the feature is gone).
export function BotsCard() {
    const { addToast } = useToast();
    const [pending, setPending] = useState<{ channel: BotChannel, code: BotLinkCode } | null>(null);
    const [creating, setCreating] = useState<BotChannel | null>(null);
    const [confirmUnlink, setConfirmUnlink] = useState<BotChannel | null>(null);

    // While a code is on screen, check every 3 s whether the bot already received it.
    const query = useQuery({ ...botsStatusQuery(), refetchInterval: pending ? 3000 : false });
    const pendingConnected = pending ? query.data?.[pending.channel].connected ?? false : false;

    useEffect(() => {
        if (pending && pendingConnected) {
            setPending(null);
            addToast(`${LABEL[pending.channel]} conectado!`, "success");
        }
    }, [pending, pendingConnected, addToast]);

    // The code expires after 10 minutes: hide it then.
    useEffect(() => {
        if (!pending) return;
        const timeout = setTimeout(() => setPending(null), Math.max(0, new Date(pending.code.expiresAt).getTime() - Date.now()));
        return () => clearTimeout(timeout);
    }, [pending]);

    async function handleConnect(channel: BotChannel) {
        setCreating(channel);
        try {
            setPending({ channel, code: await botsService.createLinkCode() });
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível gerar o código."), "error");
        } finally {
            setCreating(null);
        }
    }

    async function handleCopy(text: string) {
        try {
            await navigator.clipboard.writeText(text);
            addToast("Mensagem copiada!", "success");
        } catch {
            addToast("Não foi possível copiar. Selecione o texto e copie manualmente.", "error");
        }
    }

    async function handleUnlink() {
        const channel = confirmUnlink;
        setConfirmUnlink(null);
        if (!channel) return;
        try {
            await botsService.unlink(channel);
            await queryClient.invalidateQueries({ queryKey: ['bots-status'] });
            addToast(`${LABEL[channel]} desconectado.`, "info");
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível desconectar."), "error");
        }
    }

    if (query.isPending) return <LoadingSkeleton className="h-48 w-full rounded-2xl" />;
    if (query.isError) return (
        <SettingsCard title="Bots de mensagem">
            <div role="alert" className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-orange-50 border-1 border-orange-200 text-sm text-orange-700">
                <span className="flex-1">Não foi possível carregar os bots. Verifique sua conexão.</span>
                <div className="w-full sm:w-max">
                    <Button variant="secondary" type="button" onClick={() => query.refetch()} disabled={query.isFetching}>
                        {query.isFetching ? "Carregando..." : "Tentar novamente"}
                    </Button>
                </div>
            </div>
        </SettingsCard>
    );

    const status = query.data;
    const channels = (["telegram", "whatsapp"] as const).filter(channel => status[channel].enabled);
    if (channels.length === 0) return null;

    return (
        <>
            {confirmUnlink ?
                <ConfirmModal
                    title={`Desconectar o ${LABEL[confirmUnlink]}?`}
                    description="As mensagens desta conta deixam de ser registradas. As despesas já salvas continuam no app. Você pode conectar de novo quando quiser."
                    confirmLabel="Desconectar"
                    onDelete={handleUnlink}
                    onClose={() => setConfirmUnlink(null)}
                />
                : null}

            <SettingsCard
                title="Bots de mensagem"
                description={<>Registre despesas mandando uma mensagem, como <b>mercado 45,90</b>. O bot mostra um resumo e só salva depois que você confirma.</>}
            >
                {channels.map(channel => (
                    <ChannelSection
                        key={channel}
                        channel={channel}
                        status={status}
                        pending={pending?.channel === channel ? pending.code : null}
                        creating={creating === channel}
                        onConnect={() => handleConnect(channel)}
                        onUnlink={() => setConfirmUnlink(channel)}
                        onCopy={handleCopy}
                    />
                ))}
            </SettingsCard>
        </>
    );
}

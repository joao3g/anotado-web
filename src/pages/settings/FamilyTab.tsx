import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Copy, LogOut, RefreshCw, Shield, ShieldCheck, ShieldOff, TriangleAlert, UserMinus } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { DropdownMenu } from '../../components/DropdownMenu';
import { FormAlert } from '../../components/FormAlert';
import { LoadError } from '../../components/LoadError';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import ConfirmModal from '../../components/modals/DeleteConfirmModal';
import * as groupService from '../../api/services/group.service';
import { getApiErrorMessage } from '../../api/services/client';
import type { Family, FamilyMember } from '../../api/types/group';
import { familyQuery, planQuery } from '../../queries/group';
import { queryClient } from '../../queryClient';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { SaveFooter, SettingsCard } from './SettingsCard';
import { PlanCard } from './PlanCard';

// "K7MZQ2PA" -> "K7MZ-Q2PA" (easier to read; the dash is ignored when joining)
const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

// Admins edit the name. Others see it as text (no input they can't use). The API checks the role anyway.
function FamilyNameCard(props: { title: string, isAdmin: boolean }) {
    const authContext = useAuth();
    const { addToast } = useToast();
    const [title, setTitle] = useState(props.title);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (saving) return;
        if (!title.trim()) {
            setError("Digite o nome da família.");
            requestAnimationFrame(() => document.querySelector<HTMLElement>("main form [aria-invalid=true]")?.focus());
            return;
        }

        setFormError("");
        setSaving(true);
        try {
            await groupService.updateFamilyName(title.trim());
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['family'] }),
                authContext.refreshUser() // The sidebar shows the family name
            ]);
            addToast("Nome da família atualizado!", "success");
        } catch (error) {
            setFormError(getApiErrorMessage(error, "Não foi possível salvar o nome. Verifique sua conexão e tente de novo."));
        } finally {
            setSaving(false);
        }
    }

    if (!props.isAdmin) return (
        <SettingsCard title="Nome da família" description="Só admins podem mudar o nome.">
            <p className="text-base font-[500] [overflow-wrap:anywhere]">{props.title}</p>
        </SettingsCard>
    );

    return (
        <form onSubmit={handleSubmit} noValidate>
            <SettingsCard title="Nome da família" footer={<SaveFooter changed={title.trim() !== props.title} saving={saving} label="Salvar nome" />}>
                {formError ? <FormAlert variant="error">{formError}</FormAlert> : null}
                <Input type="text" label="Nome" maxLength={60} value={title} disabled={saving}
                    onChange={(e) => { setTitle(e.target.value); setError(""); }} error={error} />
            </SettingsCard>
        </form>
    );
}

type MemberAction = "PROMOTE" | "DEMOTE" | "REMOVE";

// Texts of the confirmation for each admin action on another person.
function memberActionTexts(action: MemberAction, name: string) {
    if (action === "PROMOTE") return {
        title: `Tornar ${name} admin?`,
        description: "Admins podem mudar o nome da família, gerar um novo código de convite, tornar outras pessoas admin e remover qualquer pessoa da família, inclusive você.",
        confirmLabel: "Tornar admin",
        success: `${name} agora é admin.`
    };
    if (action === "DEMOTE") return {
        title: `Tirar admin de ${name}?`,
        description: `${name} continua na família, mas não pode mais mudar o nome, gerar um novo código de convite nem gerenciar os membros.`,
        confirmLabel: "Tirar admin",
        success: `${name} não é mais admin.`
    };
    return {
        title: `Remover ${name} da família?`,
        description: `${name} perde o acesso às finanças desta família na hora. Os lançamentos dessa pessoa continuam com a família. Ela ainda conhece o código de convite: gere um novo código se não quiser que ela volte.`,
        confirmLabel: "Remover",
        success: `${name} foi removido(a) da família.`
    };
}

function MembersCard(props: { family: Family, isAdmin: boolean }) {
    const authContext = useAuth();
    const { addToast } = useToast();
    const [pending, setPending] = useState<{ action: MemberAction, member: FamilyMember } | null>(null);

    const memberName = (member: FamilyMember) => member.name ?? "Sem nome";

    async function handleConfirm() {
        if (!pending) return;
        const { action, member } = pending;
        const texts = memberActionTexts(action, memberName(member));
        setPending(null);

        try {
            if (action === "REMOVE") await groupService.removeMember(member.id);
            else await groupService.setMemberRole(member.id, action === "PROMOTE" ? "ADMIN" : "MEMBER");
            addToast(texts.success, "success");
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível concluir a ação."), "error");
        } finally {
            // Also after an error: the list may be old (e.g. another admin changed it on another device).
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['family'] }),
                queryClient.invalidateQueries({ queryKey: ['plan'] }), // Members count toward the plan limit
                authContext.refreshUser() // The sidebar shows the number of members
            ]);
        }
    }

    const pendingTexts = pending ? memberActionTexts(pending.action, memberName(pending.member)) : null;
    const count = props.family.members.length;

    return (
        <>
            {pending && pendingTexts ?
                <ConfirmModal
                    title={pendingTexts.title}
                    description={pendingTexts.description}
                    confirmLabel={pendingTexts.confirmLabel}
                    onDelete={handleConfirm}
                    onClose={() => setPending(null)}
                />
                : null}

            <SettingsCard title="Membros" description={`${count} pessoa${count === 1 ? "" : "s"} nesta família`} flush>
                <ul className="flex flex-col">
                    {props.family.members.map((member) => {
                        // Admins manage the others. To leave, an admin uses "Sair da família".
                        const canManage = props.isAdmin && !member.isMe;
                        const name = memberName(member);

                        return (
                            <li key={member.id} className="flex items-center gap-3 min-h-16 py-2 px-4 sm:px-6 border-t-1 border-slate-200">
                                <Avatar name={member.name} avatar={member.avatar} />
                                <div className="flex flex-col min-w-0 flex-1">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="text-sm font-[600] truncate" title={name}>{name}</span>
                                        {member.isMe ? <span className="text-sm text-neutral-600 shrink-0">(você)</span> : null}
                                    </div>
                                    {member.email ? <span className="text-xs text-neutral-600 truncate" title={member.email}>{member.email}</span> : null}
                                </div>
                                {member.role === "ADMIN" ?
                                    <span className="inline-flex items-center gap-1 shrink-0 rounded-full px-2 py-0.5 text-xs font-[600] bg-gray-100 text-gray-700">
                                        <Shield size={12} aria-hidden="true" />Admin
                                    </span>
                                    : null}
                                {canManage ?
                                    <DropdownMenu
                                        label={`Opções para ${name}`}
                                        items={[
                                            member.role === "MEMBER"
                                                ? { label: "Tornar admin", icon: <ShieldCheck size={16} aria-hidden="true" />, onSelect: () => setPending({ action: "PROMOTE", member }) }
                                                : { label: "Tirar admin", icon: <ShieldOff size={16} aria-hidden="true" />, onSelect: () => setPending({ action: "DEMOTE", member }) },
                                            "separator",
                                            { label: "Remover da família", icon: <UserMinus size={16} aria-hidden="true" />, onSelect: () => setPending({ action: "REMOVE", member }), destructive: true },
                                        ]}
                                    />
                                    // Same width as "⋯", so the Admin badges line up in an admin's list.
                                    : props.isAdmin ? <span aria-hidden="true" className="size-11 shrink-0" />
                                    : null}
                            </li>
                        );
                    })}
                </ul>
            </SettingsCard>
        </>
    );
}

// full: the family is at (or above) the plan's member limit, so the code cannot let anyone in now.
function InviteCodeCard(props: { inviteCode: string, isAdmin: boolean, full: { members: number, limit: number } | null }) {
    const { addToast } = useToast();
    const [confirmOpen, setConfirmOpen] = useState(false);
    const fieldId = useId();

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(props.inviteCode);
            addToast("Código copiado!", "success");
        } catch {
            addToast("Não foi possível copiar. Selecione o código e copie manualmente.", "error");
        }
    }

    async function handleRegenerate() {
        setConfirmOpen(false);
        try {
            await groupService.regenerateInviteCode();
            await queryClient.invalidateQueries({ queryKey: ['family'] });
            addToast("Novo código gerado. O código antigo não funciona mais.", "success");
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível gerar um novo código."), "error");
        }
    }

    return (
        <>
            {confirmOpen ?
                <ConfirmModal
                    title="Gerar um novo código?"
                    description="O código atual deixa de funcionar na hora. Quem ainda não entrou na família vai precisar do novo código."
                    confirmLabel="Gerar novo código"
                    onDelete={handleRegenerate}
                    onClose={() => setConfirmOpen(false)}
                />
                : null}

            <SettingsCard
                title="Código de convite"
                description="Quem criar uma conta e digitar este código entra na sua família e vê todas as finanças dela. Só compartilhe com quem você confia."
            >
                {/* The code stays visible: it works again once the family has room (or Premium). */}
                {props.full ?
                    <div className="flex gap-2 items-start p-4 bg-orange-50 border-1 border-orange-200 rounded-3xl text-orange-700">
                        <TriangleAlert size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="text-sm">
                            {props.full.members === props.full.limit
                                ? `A família já tem ${props.full.members} pessoas, o limite do plano Grátis. Quem usar o código agora não vai conseguir entrar.`
                                : `A família tem ${props.full.members} pessoas e o plano Grátis permite ${props.full.limit}. Quem usar o código agora não vai conseguir entrar.`}
                        </span>
                    </div>
                    : null}

                <div className="flex flex-col gap-1">
                    <label htmlFor={fieldId} className="text-sm font-[500]">Código</label>
                    <div className="flex items-center gap-1 w-full sm:w-64 pl-4 pr-1 h-12 rounded-full bg-slate-50 border-1 border-slate-200">
                        <input
                            id={fieldId}
                            readOnly
                            value={formatCode(props.inviteCode)}
                            onFocus={(e) => e.target.select()}
                            className="flex-1 min-w-0 bg-transparent font-mono text-lg font-[700] tracking-widest text-ink outline-none"
                        />
                        <button
                            type="button"
                            aria-label="Copiar código"
                            title="Copiar código"
                            className="flex justify-center items-center size-10 shrink-0 rounded-full text-neutral-600 hover:text-ink hover:bg-neutral-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                            onClick={handleCopy}
                        >
                            <Copy size={16} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {props.isAdmin ?
                    <div className="flex flex-col gap-2">
                        <div className="w-full sm:w-max">
                            <Button variant="outline" type="button" onClick={() => setConfirmOpen(true)}>
                                <RefreshCw size={16} aria-hidden="true" />Gerar novo código
                            </Button>
                        </div>
                        <span className="text-xs text-neutral-600">Ao gerar um novo código, o atual para de funcionar.</span>
                    </div>
                    : null}
            </SettingsCard>
        </>
    );
}

// Leaving fails on the API for the last member and for the only admin: say why up front instead of after the confirm.
// The API still checks it (source of truth); this only avoids a dead end.
function LeaveFamilyCard(props: { family: Family }) {
    const me = props.family.members.find(member => member.isMe);
    const admins = props.family.members.filter(member => member.role === "ADMIN").length;
    const blockedReason = props.family.members.length === 1 ? "Você é o único membro desta família."
        : me?.role === "ADMIN" && admins === 1 ? "Você é o único admin. Torne outra pessoa admin antes de sair."
        : null;

    const navigate = useNavigate();
    const authContext = useAuth();
    const { addToast } = useToast();
    const [confirmOpen, setConfirmOpen] = useState(false);
    const reasonId = useId();

    async function handleLeave() {
        setConfirmOpen(false);
        try {
            await groupService.leaveFamily();
            authContext.logout(); // Also clears the cached data of this family
            navigate("/login");
            addToast("Você saiu da família.", "info");
        } catch (error) {
            addToast(getApiErrorMessage(error, "Não foi possível sair da família."), "error");
        }
    }

    return (
        <>
            {confirmOpen ?
                <ConfirmModal
                    title="Sair da família?"
                    description="Você perde o acesso às finanças desta família e sua sessão será encerrada. Os dados continuam com a família. Para voltar, alguém precisa te passar o código de convite."
                    confirmLabel="Sair da família"
                    onDelete={handleLeave}
                    onClose={() => setConfirmOpen(false)}
                />
                : null}

            <SettingsCard
                tone="danger"
                title="Sair da família"
                description="Você perde o acesso às finanças desta família e é desconectado."
            >
                <div className="flex flex-col gap-2">
                    <div className="w-full sm:w-max">
                        <Button variant="danger" type="button" onClick={() => setConfirmOpen(true)} disabled={blockedReason !== null} describedBy={blockedReason ? reasonId : undefined}>
                            <LogOut size={16} aria-hidden="true" />Sair da família
                        </Button>
                    </div>
                    {blockedReason ? <span id={reasonId} className="text-sm text-neutral-600">{blockedReason}</span> : null}
                </div>
            </SettingsCard>
        </>
    );
}

export default function FamilyTab() {
    const query = useQuery(familyQuery());
    const plan = useQuery(planQuery()).data; // Same cache as the Plano card: one request
    const { user } = useAuth();

    // From the family list (always fresh), not from the login data. The API checks the role again anyway.
    // While the list loads (or failed), the Plano card uses the login data.
    const isAdmin = query.data
        ? query.data.members.some(member => member.isMe && member.role === "ADMIN")
        : user?.group?.role === "ADMIN";

    // First, and outside the family states: the plan loads (or fails) on its own, and #plano always exists to scroll to.
    const planCard = <div id="plano" className="scroll-mt-20"><PlanCard isAdmin={isAdmin} /></div>;

    if (query.isPending) {
        return (
            <div className="flex flex-col gap-4">
                {planCard}
                <div className="flex flex-col gap-4" aria-busy="true">
                    <LoadingSkeleton className="h-44 w-full rounded-2xl" />
                    <LoadingSkeleton className="h-64 w-full rounded-2xl" />
                    <LoadingSkeleton className="h-48 w-full rounded-2xl" />
                </div>
            </div>
        );
    }

    if (query.isError) {
        return (
            <div className="flex flex-col gap-4">
                {planCard}
                <LoadError title="Não foi possível carregar a família" retrying={query.isFetching} onRetry={() => query.refetch()} />
            </div>
        );
    }

    const memberLimit = plan?.limits.members ?? null;
    const members = query.data.members.length;

    return (
        <div className="flex flex-col gap-4">
            {planCard}
            {/* key: reset the form when the saved name or the role changes */}
            <FamilyNameCard key={`${query.data.title}-${isAdmin}`} title={query.data.title} isAdmin={isAdmin} />
            <MembersCard family={query.data} isAdmin={isAdmin} />
            <InviteCodeCard
                inviteCode={query.data.inviteCode}
                isAdmin={isAdmin}
                full={memberLimit !== null && members >= memberLimit ? { members, limit: memberLimit } : null}
            />
            <LeaveFamilyCard family={query.data} />
        </div>
    );
}

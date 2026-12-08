import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Input } from "../Input";
import { Button } from "../Button";
import { Modal } from "./Modal";
import { useToast } from "../../hooks/useToast";
import { createCategory, updateCategory } from "../../api/services/category.service";
import type { Category } from "../../api/types/category";
import { CategoryIcon } from "../Icon";
import { ColorPicker } from "../ColorPicker";

type AddOrEditCategoryModalProps = {
    onClose: () => void
    onSuccess: () => void
    data?: Category
    categories: Category[] // For the "same name" warning
}

// UI limit only (the API has none): long names wrap badly in lists and charts. An existing longer name still saves.
const MAX_TITLE = 40;

type FieldErrors = Partial<Record<"title" | "color", string>>;

export function AddOrEditCategoryModal(props: AddOrEditCategoryModalProps) {

    const [title, setTitle] = useState(props.data?.title || "");
    const [color, setColor] = useState(props.data?.color || "");

    // Shown under each field (red text, aria-invalid). A field's error clears when it changes.
    const [errors, setErrors] = useState<FieldErrors>({});

    // True while the request runs: the button is disabled, so a double tap can't create the category twice.
    const [saving, setSaving] = useState(false);

    const { addToast } = useToast();

    // A warning, not a block: two categories may share a name on purpose. Capital letters don't count.
    const normalized = title.trim().toLocaleLowerCase("pt-BR");
    const duplicate = normalized !== "" && props.categories.some(category =>
        category.id !== props.data?.id && category.title.trim().toLocaleLowerCase("pt-BR") === normalized);

    async function insertOrUpdateCategory(event: React.FormEvent) {
        event.preventDefault(); // A <form>: no page reload
        if (saving) return;

        const found: FieldErrors = {};
        if (!title.trim()) found.title = "Dê um nome para a categoria.";
        if (!color) found.color = "Escolha uma cor.";
        setErrors(found);
        if (Object.values(found).some(Boolean)) {
            // Focus the first field with a problem, after React draws the errors.
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[role=dialog] [aria-invalid=true]")?.focus());
            return;
        }

        setSaving(true);

        try {
            // No description: it is not shown anywhere. Not sending it keeps a saved one unchanged.
            const data = { title: title.trim(), color };

            if (props.data) {
                await updateCategory({ id: props.data.id, ...data });
                addToast("Categoria salva.", "success");
            }
            else {
                await createCategory(data);
                addToast("Categoria criada.", "success");
            }

            props.onSuccess();
        } catch {
            addToast("Não foi possível salvar a categoria. Tente novamente.", "error");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal
            title={props.data ? "Editar categoria" : "Nova categoria"}
            description="Separe as suas despesas por categorias. Cores facilitam o entendimento."
            onClose={props.onClose}
            onSubmit={insertOrUpdateCategory}
            focusFirstField={!props.data}
        >
            <div className="flex flex-col gap-1">
                <Input
                    type="text"
                    label="Nome"
                    value={title}
                    maxLength={Math.max(MAX_TITLE, props.data?.title.length ?? 0)}
                    onChange={(e) => { setTitle(e.target.value); setErrors(current => ({ ...current, title: undefined })); }}
                    placeholder="Ex.: Mercado"
                    aria-describedby="category-title-count"
                    error={errors.title}
                />
                <div className="flex justify-between items-start gap-3">
                    {duplicate ?
                        <span role="status" className="flex items-center gap-1 text-xs text-orange-700">
                            <TriangleAlert size={12} className="shrink-0" aria-hidden="true" />
                            Já existe uma categoria com esse nome.
                        </span>
                        : <span />}
                    <span id="category-title-count" className="text-xs text-neutral-600 tabular-nums shrink-0">{`${title.length}/${MAX_TITLE}`}</span>
                </div>
            </div>

            <ColorPicker value={color} onChange={(value) => { setColor(value); setErrors(current => ({ ...current, color: undefined })); }} error={errors.color} />

            {/* The row as it will look in the list */}
            <div className="flex flex-col gap-2">
                <span className="font-[500] text-sm">Prévia</span>
                <div className="flex items-center gap-3 w-full px-4 py-3 bg-white border-slate-200 border-1 rounded-2xl" aria-hidden="true">
                    {color ? <CategoryIcon color={color} /> : <div className="size-10 shrink-0 rounded-full bg-slate-200" />}
                    <span className="font-[600] break-words min-w-0">{title.trim() || "Nome da categoria"}</span>
                </div>
            </div>

            <div className="flex flex-row justify-end gap-x-3 mt-2">
                <div>
                    <Button
                        variant="secondary"
                        type="button"
                        onClick={props.onClose}
                    >Cancelar</Button>
                </div>

                <div>
                    <Button
                        variant="primary"
                        type="submit"
                        disabled={saving}
                    >{saving ? "Salvando..." : props.data ? "Salvar alterações" : "Criar categoria"}</Button>
                </div>
            </div>
        </Modal>
    );
}

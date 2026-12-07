import { useState } from "react";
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
}

export function AddOrEditCategoryModal(props: AddOrEditCategoryModalProps) {

    const [title, setTitle] = useState(props.data?.title || "");
    const [description, setDescription] = useState(props.data?.description || "");
    const [color, setColor] = useState(props.data?.color || "");

    // True while the request runs: the button is disabled, so a double tap can't create the category twice.
    const [saving, setSaving] = useState(false);

    const { addToast } = useToast();

    async function insertOrUpdateCategory(event: React.FormEvent) {
        event.preventDefault(); // A <form>: no page reload
        if (saving) return;

        if (!title.trim()) return addToast("Informe um nome.", "error");
        if (!color) return addToast("Escolha uma cor.", "error");

        setSaving(true);

        try {
            const data = {
                title: title.trim(),
                description,
                color
            };

            if (props.data) {
                await updateCategory({ id: props.data.id, ...data });
                addToast("Categoria editada com sucesso!", "info");
            }
            else {
                await createCategory(data);
                addToast("Categoria criada com sucesso!", "info");
            }

            props.onSuccess();
        } catch {
            if (props.data) addToast("Erro ao editar categoria!", "error");
            else addToast("Erro ao inserir categoria!", "error");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal title={props.data ? "Editar categoria" : "Nova categoria"} description="Separe as suas despesas por categorias — cores facilitam o entendimento." onClose={props.onClose} onSubmit={insertOrUpdateCategory}>
            <Input
                type="text"
                label="Título"
                value={title}
                onChange={(e) => { setTitle(e.target.value); }}
                placeholder="Ex.: Compras"
            />

            <Input
                type="text"
                label="Descrição"
                value={description}
                onChange={(e) => { setDescription(e.target.value); }}
            />

            <ColorPicker value={color} onChange={setColor} />

            <div className="flex flex-col gap-2">
                <span className="font-[500] text-sm">Preview</span>
                <div className="flex justify-between items-center w-full p-4 bg-slate-50/50 border-slate-200 border-1 rounded-3xl">
                    <div className="flex gap-2 items-center">
                        <CategoryIcon color={color} />

                        <div className="flex flex-col">
                            <span className="text-md font-[600]">
                                {title || "Nome da categoria"}
                            </span>
                            <span className="text-[11px]/2 font-italic text-neutral-600">
                                Quantidade de transações
                            </span>
                        </div>
                    </div>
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
                    >{saving ? "Salvando..." : props.data ? "Editar categoria" : "Cadastrar categoria"}</Button>
                </div>
            </div>
        </Modal>
    );
}
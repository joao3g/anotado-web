import { ChevronDown, Ellipsis, Eye, EyeOff, Search } from "lucide-react";
import { useId, useState } from "react";

interface CustomInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
}

// The label is linked to the field (htmlFor/id), so tapping it focuses the field and screen readers read it.
export function Input({ label, ...props }: CustomInputProps) {
    const generatedId = useId();
    const id = props.id ?? generatedId;

    return (
        <div className="flex flex-col gap-y-1 flex-1 w-full">
            <label htmlFor={id} className="text-sm font-[500]">{label}</label>
            <input
                {...props}
                id={id}
                className="px-4 py-2 bg-white rounded-full shadow-black-100 shadow-sm/10 text-base md:text-sm focus:outline-1 focus:outline-brand"
            />
        </div>
    )
}

// Password field with an eye button: hidden by default, shown only while the user turns it on.
// type="button" so the eye never submits the form. autoComplete is kept for password managers.
export function PasswordInput({ label, ...props }: Omit<CustomInputProps, "type">) {
    const [visible, setVisible] = useState(false);
    const id = useId();

    return (
        <div className="flex flex-col gap-y-1 flex-1 w-full">
            <label htmlFor={props.id ?? id} className="text-sm font-[500]">{label}</label>
            <div className="relative w-full">
                <input
                    id={id}
                    {...props}
                    type={visible ? "text" : "password"}
                    className="w-full pl-4 pr-11 py-2 bg-white rounded-full shadow-black-100 shadow-sm/10 text-base md:text-sm focus:outline-1 focus:outline-brand"
                />
                <button
                    type="button"
                    aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={visible}
                    title={visible ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 flex justify-center items-center size-8 rounded-full text-neutral-500 hover:text-ink hover:bg-neutral-100 cursor-pointer focus-visible:outline-1 focus-visible:outline-brand"
                    onClick={() => setVisible(current => !current)}
                >
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
        </div>
    )
}

type MoreOptionButtonProps = {
    onClick: React.MouseEventHandler
    label?: string // Screen reader text, e.g. "Mais opções para Aluguel"
}

// A real button (keyboard, focus ring) with a 44px touch target.
export function MoreOptionButton(props: MoreOptionButtonProps) {
    return (
        <button
            type="button"
            aria-label={props.label ?? "Mais opções"}
            aria-haspopup="menu"
            className="flex justify-center items-center size-11 shrink-0 rounded-full hover:bg-slate-200/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
            onClick={props.onClick}
        >
            <Ellipsis size={16} className="text-ink" fill="currentColor" />
        </button>
    );
}

export function SearchInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
    const [focus, setFocus] = useState(false);

    return (
        <div className={`flex items-center gap-2 w-full px-4 py-2 bg-white rounded-full shadow-black-100 shadow-sm/10 text-base md:text-sm ${focus ? "outline-1 outline-brand" : null}`} >
            <Search size={16} className="text-slate-600" />
            <input
                {...props}
                className="focus:outline-0"
                onFocus={() => setFocus(true)}
                onBlur={() => setFocus(false)}
            />
        </div>
    );
}

type SelectCardProps = {
    icon: React.ReactNode
    title: string
    description?: string
    selected?: boolean
    onClick: () => void
}

// A real button with aria-pressed, so keyboard and screen reader users can pick it.
export function SelectCard(props: SelectCardProps) {
    return (
        <button
            type="button"
            aria-pressed={Boolean(props.selected)}
            className={`p-3 sm:p-4 rounded-3xl flex flex-col items-start text-left border-1 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${props.selected ? "border-brand bg-brand/5 shadow-md" : "border-slate-200 hover:bg-brand/5 hover:border-brand/50"}`}
            onClick={() => props.onClick()}
        >
            <div className="mb-2 text-neutral-600">{props.icon}</div>
            <span className="text-sm font-semibold">{props.title}</span>
            <span className="hidden sm:block text-[11px] text-neutral-600">{props.description}</span>
        </button>
    );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label: string
    options?: { value: string, title: string, selected?: boolean }[]
}

export function Select({ label, ...props }: SelectProps) {
    const generatedId = useId();
    const id = props.id ?? generatedId;

    return (
        <div className="relative flex flex-col gap-y-1 flex-1">
            <label htmlFor={id} className="text-sm font-[500]">{label}</label>
            <select
                {...props}
                id={id}
                className="px-4 py-2 pr-10 bg-white appearance-none rounded-full shadow-black-100 shadow-sm/10 text-base md:text-sm focus:outline-1 focus:outline-brand cursor-pointer"
                // Options ready on the first render (e.g. the income "Mês"): start on the selected one, not on the blank prompt.
                // Options loaded later still use their own `selected`, as before.
                defaultValue={props.options?.find(option => option.selected)?.value ?? "blank"}
            >
                <option id="blank" value="blank" key="blank-option" disabled hidden>Selecione uma opção</option>
                {
                    props.options?.map((option, index) => {
                        return <option key={index} value={option.value} selected={option.selected}>{option.title}</option>
                    })
                }
            </select>

            <ChevronDown
                className="absolute bottom-3 md:bottom-2 right-4 text-neutral-600"
                size={16}
            />
        </div>
    );
}

type SliderProps = {
    onChange: () => void
    checked?: boolean // Optional: when given, the switch shows this value (e.g. in edit modals)
}

export function Slider(props: SliderProps) {
    return (
        <label className="inline-flex items-center cursor-pointer select-none">
            <input type="checkbox" className="sr-only peer" checked={props.checked} onChange={() => props.onChange()} />

            <div className="
                relative w-11 h-6 bg-gray-200 rounded-full transition-colors duration-300 peer-checked:bg-brand
                after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:size-5 after:transition-transform after:duration-300 peer-checked:after:translate-x-full
            "/>
        </label>
    );
}
import { ChevronDown, Ellipsis, Eye, EyeOff, Search, X } from "lucide-react";
import { useId, useState } from "react";

interface CustomInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
    // Shown under the field in red, linked with aria-describedby, and the field is marked aria-invalid.
    error?: string;
    // Gray help text under the field ("Mínimo de 8 caracteres."), also linked with aria-describedby.
    hint?: string;
}

// Shared field look (shadcn style): 1px border, teal ring on focus, red border when invalid.
// 44px tall on phones (touch target), 40px from md up. text-base on phones so iPhones don't zoom in.
const FIELD = "w-full h-11 md:h-10 px-4 bg-white border-1 border-slate-200 rounded-full text-base md:text-sm text-ink placeholder:text-neutral-500 outline-none transition-shadow focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/25 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/20 disabled:opacity-50 disabled:cursor-not-allowed";

function FieldHint(props: { id: string, hint?: string }) {
    if (!props.hint) return null;
    return <span id={props.id} className="text-xs text-neutral-600">{props.hint}</span>;
}

function FieldError(props: { id: string, error?: string }) {
    if (!props.error) return null;
    return <span id={props.id} className="text-xs text-red-600">{props.error}</span>;
}

// aria props for a field that may show an error, keeping any aria-describedby the caller passed.
function errorProps(errorId: string, error: string | undefined, describedBy: string | undefined) {
    return {
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [describedBy, error ? errorId : undefined].filter(Boolean).join(" ") || undefined,
    };
}

// The label is linked to the field (htmlFor/id), so tapping it focuses the field and screen readers read it.
export function Input({ label, error, hint, ...props }: CustomInputProps) {
    const generatedId = useId();
    const id = props.id ?? generatedId;
    const errorId = `${id}-error`;
    const hintId = `${id}-hint`;
    const describedBy = [props["aria-describedby"], hint ? hintId : undefined].filter(Boolean).join(" ") || undefined;

    return (
        <div className="flex flex-col gap-y-1 flex-1 w-full">
            <label htmlFor={id} className="text-sm font-[500]">{label}</label>
            <input
                {...props}
                id={id}
                {...errorProps(errorId, error, describedBy)}
                className={props.className ? `${FIELD} ${props.className}` : FIELD}
            />
            <FieldHint id={hintId} hint={hint} />
            <FieldError id={errorId} error={error} />
        </div>
    )
}

// Password field with an eye button: hidden by default, shown only while the user turns it on.
// type="button" so the eye never submits the form. autoComplete is kept for password managers.
export function PasswordInput({ label, error, hint, ...props }: Omit<CustomInputProps, "type">) {
    const [visible, setVisible] = useState(false);
    const generatedId = useId();
    const id = props.id ?? generatedId;
    const errorId = `${id}-error`;
    const hintId = `${id}-hint`;
    const describedBy = [props["aria-describedby"], hint ? hintId : undefined].filter(Boolean).join(" ") || undefined;

    return (
        <div className="flex flex-col gap-y-1 flex-1 w-full">
            <label htmlFor={id} className="text-sm font-[500]">{label}</label>
            <div className="relative w-full">
                <input
                    {...props}
                    id={id}
                    {...errorProps(errorId, error, describedBy)}
                    type={visible ? "text" : "password"}
                    className={`${FIELD} pr-11`}
                />
                <button
                    type="button"
                    aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={visible}
                    title={visible ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-0 md:right-1 top-1/2 -translate-y-1/2 flex justify-center items-center size-11 md:size-8 rounded-full text-neutral-500 hover:text-ink hover:bg-neutral-100 cursor-pointer focus-visible:outline-1 focus-visible:outline-brand"
                    onClick={() => setVisible(current => !current)}
                >
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
            <FieldHint id={hintId} hint={hint} />
            <FieldError id={errorId} error={error} />
        </div>
    )
}

type MoreOptionButtonProps = {
    onClick: React.MouseEventHandler
    label?: string // Screen reader text, e.g. "Mais opções para Aluguel"
    ref?: React.Ref<HTMLButtonElement> // DropdownMenu returns focus here when the menu closes
    expanded?: boolean // aria-expanded: whether its menu is open
    controls?: string // aria-controls: the menu's id while open
}

// A real button (keyboard, focus ring) with a 44px touch target.
export function MoreOptionButton({ ref, ...props }: MoreOptionButtonProps) {
    return (
        <button
            ref={ref}
            type="button"
            aria-label={props.label ?? "Mais opções"}
            aria-haspopup="menu"
            aria-expanded={props.expanded}
            aria-controls={props.controls}
            className={`flex justify-center items-center size-11 shrink-0 rounded-full hover:bg-neutral-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${props.expanded ? "bg-neutral-100" : ""}`}
            onClick={props.onClick}
        >
            <Ellipsis size={16} className="text-ink" fill="currentColor" />
        </button>
    );
}

type SearchInputProps = React.InputHTMLAttributes<HTMLInputElement> & {
    onClear?: () => void // Shows a "×" (Limpar busca) while there is text
}

export function SearchInput({ onClear, ...props }: SearchInputProps) {
    // focus-within on the wrapper: the ring shows around the icon and the field together.
    return (
        <div className="flex items-center gap-2 w-full h-11 md:h-10 pl-4 pr-1 bg-white border-1 border-slate-200 rounded-full text-base md:text-sm transition-shadow focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/25">
            <Search size={16} className="text-neutral-600 shrink-0" />
            <input
                {...props}
                className="w-full bg-transparent text-ink placeholder:text-neutral-500 outline-none"
            />
            {onClear && props.value ?
                <button
                    type="button"
                    aria-label="Limpar busca"
                    title="Limpar busca"
                    className="flex justify-center items-center size-9 md:size-8 shrink-0 rounded-full text-neutral-500 hover:text-ink hover:bg-neutral-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                    onClick={onClear}
                >
                    <X size={16} />
                </button>
                : <span className="size-9 md:size-8 shrink-0" />}
        </div>
    );
}

type SegmentedControlProps<T extends string> = {
    label: string
    options: { value: T, label: string, icon?: React.ReactNode }[]
    value: T | undefined
    onChange: (value: T) => void
}

// One choice out of a few, in a single row (shadcn "ToggleGroup" look). Native radio buttons inside:
// arrow keys move the choice and screen readers hear "radio button, 2 of 3", with no extra code.
export function SegmentedControl<T extends string>(props: SegmentedControlProps<T>) {
    const name = useId();
    const count = props.options.length;
    const selectedIndex = props.options.findIndex(option => option.value === props.value);

    return (
        <fieldset className="flex flex-col gap-y-1 min-w-0">
            <legend className="text-sm font-[500] mb-1">{props.label}</legend>
            <div className="relative grid gap-1 p-1 rounded-full bg-neutral-100" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                {/* The white "selected" pill: one element that slides to the chosen option (CSS transform, 200ms).
                    Width = one column; each step = one column + the 4px gap. No slide with "reduce motion". */}
                {selectedIndex >= 0 ?
                    <span
                        aria-hidden="true"
                        className="absolute top-1 bottom-1 left-1 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
                        style={{
                            width: `calc((100% - 0.5rem - ${count - 1} * 0.25rem) / ${count})`,
                            transform: `translateX(calc(${selectedIndex} * (100% + 0.25rem)))`
                        }}
                    />
                    : null}
                {props.options.map(option => (
                    <label
                        key={option.value}
                        className="relative flex justify-center items-center gap-1.5 h-10 md:h-9 px-2 rounded-full text-sm font-[500] cursor-pointer text-neutral-600 hover:text-ink has-checked:text-ink transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand"
                    >
                        <input
                            type="radio"
                            name={name}
                            value={option.value}
                            checked={props.value === option.value}
                            onChange={() => props.onChange(option.value)}
                            className="sr-only"
                        />
                        {option.icon}
                        <span className="truncate">{option.label}</span>
                    </label>
                ))}
            </div>
        </fieldset>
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
    error?: string // Same as Input: red text under the field, aria-invalid
}

export function Select({ label, error, ...props }: SelectProps) {
    const generatedId = useId();
    const id = props.id ?? generatedId;
    const errorId = `${id}-error`;

    return (
        <div className="flex flex-col gap-y-1 flex-1">
            <label htmlFor={id} className="text-sm font-[500]">{label}</label>
            <div className="relative">
                <select
                    {...props}
                    id={id}
                    {...errorProps(errorId, error, props["aria-describedby"])}
                    className={`${FIELD} pr-10 appearance-none cursor-pointer`}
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
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-4 text-neutral-600"
                    size={16}
                />
            </div>
            <FieldError id={errorId} error={error} />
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
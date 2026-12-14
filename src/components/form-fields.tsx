import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";

// Поля публичных форм (бал и дефиле): подчёркнутый ввод на тёмном фоне.

export type ClassOption = { id: string; name: string };

export const inputClass =
  "h-13 w-full border-0 border-b bg-transparent px-0 text-lg text-ivory placeholder:text-mist/50 outline-none transition-colors duration-500 hover:border-ivory/50 focus:border-champagne focus-visible:outline-none";

export function ClassSelect({
  id,
  classes,
  placeholder,
  defaultValue,
  error,
}: {
  id: string;
  classes: ClassOption[];
  placeholder: string;
  defaultValue?: string;
  error?: string;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        name={id}
        required
        defaultValue={defaultValue ?? ""}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${inputClass} appearance-none pr-8 [&>option]:bg-midnight ${error ? "border-red-300" : "border-ivory/25"}`}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <CaretDownIcon
        size={18}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-champagne"
      />
    </div>
  );
}

export function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="caps block text-champagne">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}

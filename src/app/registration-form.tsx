"use client";

import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import { useActionState, useState } from "react";
import { registerStudent, type Attendance, type RegisterState } from "@/app/actions/register";
import { Turnstile } from "@/components/turnstile";
import { getDictionary, type Locale } from "@/i18n/dictionary";
import { ReceiptInput } from "./receipt-input";

type ClassOption = { id: string; name: string };

const initial: RegisterState = { status: "idle" };

const inputClass =
  "h-13 w-full border-0 border-b bg-transparent px-0 text-lg text-ivory placeholder:text-mist/50 outline-none transition-colors duration-500 hover:border-ivory/50 focus:border-champagne focus-visible:outline-none";

const ROMAN = ["I", "II", "III"];

export function RegistrationForm({
  classes,
  turnstileSiteKey,
  locale,
}: {
  classes: ClassOption[];
  turnstileSiteKey: string;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const f = t.form;
  const [state, action, pending] = useActionState(registerStudent, initial);
  const [dismissed, setDismissed] = useState<RegisterState | null>(null);
  // Живут вне формы с key: переживают её перемонтирование после ошибки сервера.
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);

  if (state.status === "success" && state !== dismissed) {
    const summary = state.matchedPartner
      ? f.success.matched(state.fullName, state.matchedPartner)
      : state.partnerName
        ? f.success.waiting(state.fullName, state.partnerName)
        : f.success.spectator(state.fullName);
    return (
      <div role="status" className="py-2 sm:py-4">
        <span className="grid size-14 place-items-center rounded-full border border-champagne/60 text-champagne">
          <CheckIcon size={24} weight="light" aria-hidden />
        </span>
        <p className="mt-6 font-display text-4xl font-light italic sm:text-5xl">{f.success.title}</p>
        <p className="mt-4 leading-relaxed text-ivory/90">{summary}</p>
        <p className="caps mt-8 text-champagne">{f.success.nextTitle}</p>
        <ol className="mt-3">
          {f.success.next.map((text, i) => (
            <li key={i} className="flex gap-5 border-t border-champagne/15 py-4 leading-relaxed text-mist">
              <span className="w-6 shrink-0 font-display text-xl leading-6 text-champagne italic">{ROMAN[i]}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            setDismissed(state);
            setAttendance(null);
            setReceipt(null);
          }}
          className="caps link-line mt-6 min-h-11 text-mist transition-colors hover:text-champagne"
        >
          {f.success.another}
        </button>
      </div>
    );
  }

  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const values = state.status === "error" ? (state.values ?? {}) : {};
  const formMessage = state.status === "error" ? state.message : undefined;
  // Новый key после каждой отправки: форма перемонтируется с введёнными значениями и свежей капчей.
  const formKey = state.status === "error" ? state.id : state.status;
  const isPair = attendance === "pair";

  return (
    <form key={formKey} action={action} noValidate className="space-y-8">
      <Field id="fullName" label={f.fullName} error={errors.fullName}>
        <input
          id="fullName"
          name="fullName"
          autoComplete="name"
          required
          minLength={3}
          maxLength={120}
          defaultValue={values.fullName}
          placeholder={f.fullNamePlaceholder}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "fullName-error" : undefined}
          className={`${inputClass} ${errors.fullName ? "border-red-300" : "border-ivory/25"}`}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-[minmax(0,10rem)_1fr]">
        <Field id="classId" label={f.class} error={errors.classId}>
          <ClassSelect
            id="classId"
            classes={classes}
            placeholder={f.classPlaceholder}
            defaultValue={values.classId}
            error={errors.classId}
          />
        </Field>

        <Field id="phone" label={f.phone} error={errors.phone}>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={32}
            defaultValue={values.phone}
            placeholder="+7 700 123 45 67"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            className={`${inputClass} ${errors.phone ? "border-red-300" : "border-ivory/25"}`}
          />
        </Field>
      </div>

      <fieldset aria-describedby={errors.attendance ? "attendance-error" : undefined}>
        <legend className="caps text-champagne">{f.attendance}</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(
            [
              ["pair", f.pair, f.pairNote],
              ["spectator", f.spectator, f.spectatorNote],
            ] as const
          ).map(([value, label, note]) => {
            const checked = attendance === value;
            return (
              <label
                key={value}
                className={`group relative flex min-h-24 cursor-pointer flex-col justify-between border px-4 py-3.5 transition-colors duration-500 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-champagne ${
                  checked
                    ? "border-champagne bg-champagne/10"
                    : errors.attendance
                      ? "border-red-300"
                      : "border-ivory/25 hover:border-ivory/50"
                }`}
              >
                <input
                  type="radio"
                  name="attendance"
                  value={value}
                  checked={checked}
                  onChange={() => setAttendance(value)}
                  className="sr-only"
                />
                <span className={`font-display text-2xl leading-tight ${checked ? "text-champagne" : "text-ivory"}`}>
                  {label}
                </span>
                <span className="mt-2 text-xs leading-snug text-mist">{note}</span>
                {checked ? (
                  <CheckIcon size={16} aria-hidden className="absolute top-3.5 right-3.5 text-champagne" />
                ) : null}
              </label>
            );
          })}
        </div>
        {errors.attendance ? (
          <p id="attendance-error" className="mt-2 text-sm text-red-300">
            {errors.attendance}
          </p>
        ) : null}
      </fieldset>

      {isPair ? (
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-[1fr_minmax(0,10rem)]">
            <Field id="partnerName" label={f.partnerName} error={errors.partnerName}>
              <input
                id="partnerName"
                name="partnerName"
                autoComplete="off"
                required
                maxLength={120}
                defaultValue={values.partnerName}
                placeholder={f.partnerNamePlaceholder}
                aria-invalid={Boolean(errors.partnerName)}
                aria-describedby={errors.partnerName ? "partnerName-error" : "partner-hint"}
                className={`${inputClass} ${errors.partnerName ? "border-red-300" : "border-ivory/25"}`}
              />
            </Field>
            <Field id="partnerClassId" label={f.partnerClass} error={errors.partnerClassId}>
              <ClassSelect
                id="partnerClassId"
                classes={classes}
                placeholder={f.classPlaceholder}
                defaultValue={values.partnerClassId}
                error={errors.partnerClassId}
              />
            </Field>
          </div>
          <p id="partner-hint" className="text-xs leading-relaxed text-mist">
            {f.partnerHint}
          </p>
        </div>
      ) : null}

      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-mist">{f.payment}</p>
        <ReceiptInput file={receipt} onChange={setReceipt} error={errors.receipt} texts={f.receipt} />
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-mist">
          <input
            type="checkbox"
            name="consent"
            required
            defaultChecked={values.consent}
            className="mt-0.5 size-4 shrink-0 accent-champagne"
            aria-invalid={Boolean(errors.consent)}
          />
          <span>{f.consent}</span>
        </label>
        {errors.consent ? <p className="mt-2 text-sm text-red-300">{errors.consent}</p> : null}
      </div>

      <Turnstile siteKey={turnstileSiteKey} failedText={t.errors.turnstileFailed} />

      {formMessage ? (
        <p role="alert" className="border border-red-300/50 px-4 py-3 text-sm text-red-200">
          {formMessage}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className="btn-invite btn-invite-solid w-full sm:w-auto">
        {pending ? f.sending : f.submit}
      </button>
    </form>
  );
}

function ClassSelect({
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

function Field({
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

"use client";

import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import { useActionState, useState } from "react";
import { registerStudent, type RegisterState } from "@/app/actions/register";
import { Turnstile } from "@/components/turnstile";
import { ReceiptInput } from "./receipt-input";

type ClassOption = { id: string; name: string };

const initial: RegisterState = { status: "idle" };

const inputClass =
  "h-13 w-full border-0 border-b bg-transparent px-0 text-lg text-ivory placeholder:text-mist/50 outline-none transition-colors duration-500 hover:border-ivory/50 focus:border-champagne focus-visible:outline-none";

export function RegistrationForm({
  classes,
  turnstileSiteKey,
  paymentInfo,
}: {
  classes: ClassOption[];
  turnstileSiteKey: string;
  paymentInfo: string;
}) {
  const [state, action, pending] = useActionState(registerStudent, initial);
  const [dismissed, setDismissed] = useState<RegisterState | null>(null);
  // Живут вне формы с key: переживают её перемонтирование после ошибки сервера.
  const [solo, setSolo] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);

  if (state.status === "success" && state !== dismissed) {
    return (
      <div role="status" className="py-2 sm:py-4">
        <span className="grid size-14 place-items-center rounded-full border border-champagne/60 text-champagne">
          <CheckIcon size={24} weight="light" aria-hidden />
        </span>
        <p className="mt-6 font-display text-4xl font-light italic sm:text-5xl">Заявка принята</p>
        <p className="mt-4 text-ivory/90">
          {state.fullName}
          {state.partnerName ? ` и ${state.partnerName}` : ""}, заявка на проверке. Что дальше:
        </p>
        <ol className="mt-6">
          {[
            "Казначей сверит квитанцию с поступлением на счёт.",
            "После подтверждения оплаты ты в списке на вход.",
            "На входе назови фамилию.",
          ].map((text, i) => (
            <li key={i} className="flex gap-5 border-t border-champagne/15 py-4 leading-relaxed text-mist">
              <span className="w-6 shrink-0 font-display text-xl leading-6 text-champagne italic">
                {["I", "II", "III"][i]}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            setDismissed(state);
            setSolo(false);
            setReceipt(null);
          }}
          className="caps link-line mt-6 min-h-11 text-mist transition-colors hover:text-champagne"
        >
          Зарегистрировать другого ученика
        </button>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values ?? {} : {};
  const formMessage = state.status === "error" ? state.message : undefined;
  // Новый key после каждой отправки: форма перемонтируется с введёнными значениями и свежей капчей.
  const formKey = state.status === "error" ? state.id : state.status;

  return (
    <form
      key={formKey}
      action={action}
      noValidate
      className="space-y-8"
    >
      <Field id="fullName" label="Твои фамилия и имя" error={errors.fullName}>
        <input
          id="fullName"
          name="fullName"
          autoComplete="name"
          required
          minLength={3}
          maxLength={120}
          defaultValue={values.fullName}
          placeholder="Азамат Анарбек"
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "fullName-error" : undefined}
          className={`${inputClass} ${errors.fullName ? "border-red-300" : "border-ivory/25"}`}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-[minmax(0,10rem)_1fr]">
        <Field id="classId" label="Класс" error={errors.classId}>
          <div className="relative">
          <select
            id="classId"
            name="classId"
            required
            defaultValue={values.classId ?? ""}
            aria-invalid={Boolean(errors.classId)}
            aria-describedby={errors.classId ? "classId-error" : undefined}
            className={`${inputClass} appearance-none pr-8 [&>option]:bg-midnight ${errors.classId ? "border-red-300" : "border-ivory/25"}`}
          >
            <option value="" disabled>
              Выбери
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
        </Field>

        <Field id="phone" label="Телефон" error={errors.phone}>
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

      <div className="space-y-4">
        <Field id="partnerName" label="Фамилия и имя пары" error={solo ? undefined : errors.partnerName}>
          <input
            id="partnerName"
            name="partnerName"
            autoComplete="off"
            maxLength={120}
            disabled={solo}
            defaultValue={values.partnerName}
            placeholder={solo ? "Иду без пары" : "Айгерим Нурлан"}
            aria-invalid={!solo && Boolean(errors.partnerName)}
            aria-describedby={!solo && errors.partnerName ? "partnerName-error" : undefined}
            className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-40 ${
              !solo && errors.partnerName ? "border-red-300" : "border-ivory/25"
            }`}
          />
        </Field>
        <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-mist">
          <input
            type="checkbox"
            name="solo"
            checked={solo}
            onChange={(e) => setSolo(e.target.checked)}
            className="size-4 shrink-0 accent-champagne"
          />
          Иду без пары
        </label>
      </div>

      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-mist">{paymentInfo}</p>
        <Field id="payerName" label="Имя отправителя перевода" error={errors.payerName}>
          <input
            id="payerName"
            name="payerName"
            autoComplete="off"
            required
            maxLength={120}
            defaultValue={values.payerName}
            placeholder="Азамат А."
            aria-invalid={Boolean(errors.payerName)}
            aria-describedby={errors.payerName ? "payerName-error" : "payerName-hint"}
            className={`${inputClass} ${errors.payerName ? "border-red-300" : "border-ivory/25"}`}
          />
          <p id="payerName-hint" className="pt-1 text-xs text-mist">
            Как оно записано в банке у того, кто переводил. Если платили родители, укажи их.
          </p>
        </Field>
        <ReceiptInput file={receipt} onChange={setReceipt} error={errors.receipt} />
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
          <span>
            Согласен(на), что ФИО, класс, телефон, имя пары, имя отправителя и квитанцию увидят организаторы бала. Данные нужны только для этого бала.
          </span>
        </label>
        {errors.consent ? <p className="mt-2 text-sm text-red-300">{errors.consent}</p> : null}
      </div>

      <Turnstile siteKey={turnstileSiteKey} />

      {formMessage ? (
        <p role="alert" className="border border-red-300/50 px-4 py-3 text-sm text-red-200">
          {formMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="btn-invite btn-invite-solid w-full sm:w-auto"
      >
        {pending ? "Отправляем…" : "Отправить заявку"}
      </button>
    </form>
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

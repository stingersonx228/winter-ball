"use client";

import { CheckIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { registerRunway, type RunwayState } from "@/app/actions/runway";
import { ClassSelect, Field, inputClass, type ClassOption } from "@/components/form-fields";
import { Turnstile } from "@/components/turnstile";
import { getDictionary, type Locale } from "@/i18n/dictionary";

const initial: RunwayState = { status: "idle" };

export function RunwayForm({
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
  const r = t.runway;
  const [state, action, pending] = useActionState(registerRunway, initial);
  const [dismissed, setDismissed] = useState<RunwayState | null>(null);

  if (state.status === "success" && state !== dismissed) {
    return (
      <div role="status" className="py-2 sm:py-4">
        <span className="grid size-14 place-items-center rounded-full border border-champagne/60 text-champagne">
          <CheckIcon size={24} weight="light" aria-hidden />
        </span>
        <p className="mt-6 font-display text-4xl font-light italic sm:text-5xl">{r.success.title}</p>
        <p className="mt-4 leading-relaxed text-ivory/90">{r.success.text(state.fullName)}</p>
        <p className="mt-6 border-t border-champagne/15 pt-6 leading-relaxed text-mist">{r.success.ball}</p>
        <div className="mt-6 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-8">
          <Link href="/#register" className="caps inline-flex min-h-11 items-center text-champagne">
            <span className="link-line">{r.success.ballLink}</span>
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(state)}
            className="caps link-line min-h-11 text-mist transition-colors hover:text-champagne"
          >
            {r.success.another}
          </button>
        </div>
      </div>
    );
  }

  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const values = state.status === "error" ? (state.values ?? {}) : {};
  const formMessage = state.status === "error" ? state.message : undefined;
  // Новый key после каждой отправки: форма перемонтируется с введёнными значениями и свежей капчей.
  const formKey = state.status === "error" ? state.id : state.status;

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
          placeholder={f.partnerNamePlaceholder}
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

      <Field id="look" label={`${r.look} · ${r.lookOptional}`} error={errors.look}>
        <textarea
          id="look"
          name="look"
          rows={2}
          maxLength={300}
          defaultValue={values.look}
          placeholder={r.lookPlaceholder}
          aria-invalid={Boolean(errors.look)}
          aria-describedby={errors.look ? "look-error" : undefined}
          className={`${inputClass} h-auto min-h-13 resize-none py-3 leading-snug ${errors.look ? "border-red-300" : "border-ivory/25"}`}
        />
      </Field>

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
          <span>{r.consent}</span>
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
        {pending ? f.sending : r.submit}
      </button>
    </form>
  );
}

const messages: Record<string, string> = {
  registration_closed: "Регистрация сейчас закрыта.",
  unknown_class: "Такого класса нет в списке.",
  duplicate_name: "Ученик с таким ФИО в этом классе уже зарегистрирован.",
  duplicate_phone: "Этот номер телефона уже использован при регистрации.",
  receipt_required: "Приложи квитанцию об оплате.",
  payer_required: "Укажи имя отправителя перевода.",
  not_found: "Заявка не найдена или у вас нет к ней доступа.",
  reason_required: "Укажите причину отклонения.",
  already_checked_in: "Ученик уже отмечен на входе.",
  not_verified: "Заявка не подтверждена — пропустить нельзя.",
  not_paid: "Оплата не отмечена — пропустить нельзя.",
  partner_required: "Укажите фамилию и имя пары.",
  unknown_partner_class: "Укажите класс пары.",
  partner_is_self: "Нельзя связать ученика с самим собой.",
  unknown_attendance: "Выберите: пара или зритель.",
  already_linked: "Один из учеников уже связан с парой. Сначала разорвите связь.",
  voting_closed: "Голосование сейчас закрыто.",
  photo_not_found: "Это фото больше не участвует в голосовании. Обновите страницу.",
};

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// Достаёт код из ошибки RPC (raise exception 'code') и переводит на русский.
export function rpcErrorMessage(error: { message?: string; code?: string } | null): string {
  if (!error) return "Неизвестная ошибка.";
  const known = error.message ? messages[error.message] : undefined;
  if (known) return known;
  if (error.code === "42501") return "Недостаточно прав.";
  if (error.code === "23503") return "Нельзя удалить: на это есть ссылки (например, заявки).";
  if (error.code === "23505") return "Такая запись уже есть.";
  return "Что-то пошло не так. Попробуйте ещё раз.";
}

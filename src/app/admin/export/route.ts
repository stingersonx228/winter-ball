import ExcelJS from "exceljs";
import { NextResponse, type NextRequest } from "next/server";
import { event } from "@/config/event";
import { getSession } from "@/lib/auth";
import { filtersSchema, listRegistrations, type RegistrationRow } from "@/lib/admin-data";
import { formatPhone, statusLabel } from "@/lib/format";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: event.timeZone ?? "UTC",
  }).format(new Date(iso));
}

function byClassThenName(a: RegistrationRow, b: RegistrationRow) {
  return (
    a.className.localeCompare(b.className, "ru", { numeric: true }) ||
    a.fullName.localeCompare(b.fullName, "ru")
  );
}

function styleHeader(sheet: ExcelJS.Worksheet) {
  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6ECF8" } };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } };
}

// Выгрузка заявок в Excel. Права режет RLS: классрук получает только свой класс.
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session.kind !== "staff") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const filters = filtersSchema.parse({
    q: sp.get("q") || undefined,
    class: sp.get("class") || undefined,
    status: sp.get("status") || undefined,
    paid: sp.get("paid") || undefined,
    pairing: sp.get("pairing") || undefined,
  });

  let rows: RegistrationRow[];
  try {
    rows = (await listRegistrations(filters)).sort(byClassThenName);
  } catch (error) {
    console.error("export failed", error);
    return NextResponse.json({ error: "Не удалось загрузить заявки" }, { status: 500 });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = event.title;
  wb.created = new Date();

  const all = wb.addWorksheet("Заявки");
  all.columns = [
    { header: "№", key: "n", width: 6 },
    { header: "ФИО", key: "name", width: 32 },
    { header: "Класс", key: "class", width: 8 },
    { header: "Участие", key: "attendance", width: 12 },
    { header: "Пара", key: "partner", width: 32 },
    { header: "Класс пары", key: "partnerClass", width: 11 },
    { header: "Пара связана", key: "linked", width: 13 },
    { header: "Телефон", key: "phone", width: 18 },
    { header: "Откуда", key: "source", width: 10 },
    { header: "Чек", key: "receipt", width: 8 },
    { header: "Статус", key: "status", width: 20 },
    { header: "Пришёл", key: "arrived", width: 18 },
    { header: "Причина отказа", key: "reason", width: 30 },
    { header: "Дата заявки", key: "created", width: 18 },
  ];
  rows.forEach((r, i) =>
    all.addRow({
      n: i + 1,
      name: r.fullName,
      class: r.className,
      attendance: r.attendance === "pair" ? "Пара" : "Зритель",
      partner: r.partnerName ?? "",
      partnerClass: r.partnerClassName ?? "",
      linked: r.attendance === "pair" ? (r.partnerId ? "Да" : "Не найдена") : "",
      phone: formatPhone(r.phone),
      source: r.source === "list" ? "Список" : "Сайт",
      receipt: r.receiptPath ? "Есть" : "Нет",
      status: statusLabel[r.status],
      arrived: formatDate(r.checkedInAt),
      reason: r.rejectionReason ?? "",
      created: formatDate(r.createdAt),
    }),
  );
  styleHeader(all);

  // Лист для входа: только допущенные, по классам и алфавиту, с колонкой под галочку.
  const door = wb.addWorksheet("Список на вход");
  door.columns = [
    { header: "№", key: "n", width: 6 },
    { header: "ФИО", key: "name", width: 36 },
    { header: "Класс", key: "class", width: 8 },
    { header: "Пара", key: "partner", width: 32 },
    { header: "Отметка", key: "mark", width: 12 },
  ];
  rows
    .filter((r) => r.status === "verified" && r.paid)
    .forEach((r, i) => door.addRow({
        n: i + 1,
        name: r.fullName,
        class: r.className,
        partner: r.partnerName ?? "Зритель",
        mark: r.checkedInAt ? "✓" : "",
      }));
  styleHeader(door);
  door.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

  const buffer = await wb.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `winter-ball-${stamp}.xlsx`;

  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

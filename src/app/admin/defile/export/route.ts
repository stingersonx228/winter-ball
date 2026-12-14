import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { event } from "@/config/event";
import { getSession } from "@/lib/auth";
import { listRunway } from "@/lib/admin-data";
import { compareClasses, formatPhone } from "@/lib/format";

// Список дефиле в Excel: по классам и алфавиту. Только для админа.
export async function GET() {
  const session = await getSession();
  if (session.kind !== "staff" || session.staff.role !== "admin") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let rows;
  try {
    rows = (await listRunway()).sort(
      (a, b) => compareClasses(a, b) || a.fullName.localeCompare(b.fullName, "ru"),
    );
  } catch (error) {
    console.error("runway export failed", error);
    return NextResponse.json({ error: "Не удалось загрузить список" }, { status: 500 });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = event.title;
  wb.created = new Date();
  const sheet = wb.addWorksheet("Дефиле");
  sheet.columns = [
    { header: "№", key: "n", width: 6 },
    { header: "ФИО", key: "name", width: 32 },
    { header: "Класс", key: "class", width: 8 },
    { header: "Телефон", key: "phone", width: 18 },
    { header: "Образ", key: "look", width: 44 },
    { header: "На балу", key: "ball", width: 30 },
  ];
  rows.forEach((r, i) =>
    sheet.addRow({
      n: i + 1,
      name: r.fullName,
      class: r.className,
      phone: formatPhone(r.phone),
      look: r.look ?? "",
      ball: !r.ball
        ? "Не зарегистрирована"
        : r.ball.attendance === "spectator"
          ? "Зритель"
          : `Пара${r.ball.partnerName ? `: ${r.ball.partnerName}` : ""}`,
    }),
  );
  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6ECF8" } };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const buffer = await wb.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="winter-ball-defile-${stamp}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}

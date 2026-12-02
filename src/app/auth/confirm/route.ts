import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const allowedTypes = new Set<EmailOtpType>(["email", "magiclink", "invite"]);

function isAllowedType(value: string | null): value is EmailOtpType {
  return value !== null && allowedTypes.has(value as EmailOtpType);
}

// Сюда ведут ссылки из писем (приглашение и вход). Ставит сессию и отправляет в админку.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");

  const target = request.nextUrl.clone();
  target.search = "";

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && isAllowedType(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (ok) {
    target.pathname = "/admin";
  } else {
    target.pathname = "/login";
    target.searchParams.set("error", "link");
  }
  return NextResponse.redirect(target);
}

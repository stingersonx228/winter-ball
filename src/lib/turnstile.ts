import "server-only";
import { z } from "zod";
import { publicEnv, serverEnv } from "@/lib/env";

const responseSchema = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  "error-codes": z.array(z.string()).optional(),
});

// Тестовые секреты Cloudflare (1x…, 2x…, 3x…) отвечают фиктивным доменом, его не сверяем.
const isTestSecret = (secret: string) => /^[123]x0{20,}AA$/.test(secret);

// Проверка токена Cloudflare Turnstile на сервере.
export async function verifyTurnstile(token: string, remoteIp: string | null): Promise<boolean> {
  const secret = serverEnv().TURNSTILE_SECRET_KEY;
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const parsed = responseSchema.safeParse(await res.json());
    if (!parsed.success || !parsed.data.success) return false;
    if (isTestSecret(secret)) return true;
    // Токен должен быть получен на нашем сайте, а не на чужой странице с тем же ключом.
    return parsed.data.hostname === new URL(publicEnv().NEXT_PUBLIC_SITE_URL).hostname;
  } catch {
    return false;
  }
}

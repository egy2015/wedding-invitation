"use server";

import { z } from "zod";
import { env } from "@/env";
import { db } from "@/db";
import { hasDashboardAccess } from "@/db/access";
import { issueLoginToken, LOGIN_TOKEN_MINUTES } from "@/db/sessions";
import { normalizeEmail } from "@/lib/access-policy";
import { sendEmail } from "@/lib/mailer";

export type LoginState = { ok: boolean; message: string };

export async function sendMagicLinkAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = z.email().max(254).safeParse(normalizeEmail(String(formData.get("email") ?? "")));
  if (!email.success) return { ok: false, message: "Email tidak valid" };
  if (!await hasDashboardAccess(db, email.data)) return { ok: false, message: "Email belum diberi akses. Hubungi admin undangan." };

  const token = await issueLoginToken(db, email.data);
  if (!token) return { ok: false, message: "Terlalu sering meminta link. Coba lagi dalam beberapa menit." };
  // SITE_URL, not the request Host header, so the link cannot be spoofed.
  const link = `${env.SITE_URL}/auth/callback?token=${token}`;
  const sent = await sendEmail({
    to: email.data,
    subject: "Link masuk undangan",
    text: `Halo,\n\nKlik link berikut untuk masuk ke pengelolaan undangan:\n${link}\n\nLink berlaku ${LOGIN_TOKEN_MINUTES} menit dan hanya bisa dipakai sekali. Abaikan email ini bila kamu tidak memintanya.\n\ninvitation.riburupa.com`,
  });
  if (!sent) return { ok: false, message: "Gagal mengirim link login, coba lagi beberapa saat" };
  return { ok: true, message: "Link login sudah dikirim. Cek email kamu (termasuk folder spam)." };
}

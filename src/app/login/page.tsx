"use client";

import { useActionState, useEffect, useState } from "react";
import { sendMagicLinkAction } from "./actions";

const errors: Record<string, string> = {
  akses: "Akun Google ini belum diberi akses. Minta admin menambahkan email kamu di Akses Petugas.",
  google: "Login Google gagal atau email belum terverifikasi. Coba lagi.",
  state: "Sesi login kedaluwarsa. Coba lagi.",
  config: "Login Google belum dikonfigurasi. Hubungi admin.",
  expired: "Link login sudah dipakai atau kedaluwarsa. Minta link baru.",
};

export default function LoginPage() {
  const [state, action, pending] = useActionState(sendMagicLinkAction, { ok: false, message: "" });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error") ?? (params.has("expired") ? "expired" : "");
    setNotice(errors[error] ?? "");
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4">
      <form action={action} className="w-full max-w-sm space-y-4 rounded-xl border bg-white p-6 shadow-sm">
        <div><p className="text-sm font-medium text-neutral-500">Undangan RibuRupa</p><h1 className="mt-1 text-xl font-semibold">Masuk untuk mengelola undangan</h1></div>
        {notice && <p role="alert" className="text-sm text-red-700">{notice}</p>}
        <a href="/auth/google" className="btn-primary flex w-full items-center justify-center gap-2">Masuk dengan Google</a>
        <p className="text-center text-xs text-neutral-500">atau lewat link email</p>
        <p className="text-sm text-neutral-600">Masuk dengan akun Google atau email yang sudah diberi akses oleh admin.</p>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" />
        </div>
        <button type="submit" disabled={pending} className="btn-secondary w-full">
          {pending ? "Mengirim..." : "Kirim link login"}
        </button>
        {state.message && (
          <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.message}
          </p>
        )}
      </form>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { deleteSession } from "@/db/sessions";
import { requireUser, SESSION_COOKIE } from "@/lib/auth";
import { adminRole } from "@/db/access";

export const metadata: Metadata = { robots: { index: false } };

async function signOutAction() {
  "use server";
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(db, token);
  store.delete(SESSION_COOKIE);
  redirect("/login");
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const role = await adminRole(db, user.email);

  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="font-semibold">
            Kelola Tamu
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {role && <Link href="/dashboard/invitations" className="btn-secondary">Undangan</Link>}
            {role?.canManageAdmins && <Link href="/dashboard/admins" className="btn-secondary">Admin</Link>}
            <span className="hidden text-neutral-600 sm:inline">{user.email}</span>
            <form action={signOutAction}>
              <button type="submit" className="btn-secondary">
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}

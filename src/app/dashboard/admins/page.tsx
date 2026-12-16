import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { db } from "@/db";
import { adminInvitations, admins, invitations } from "@/db/schema";
import { removeAdminAction } from "@/features/admins/actions";
import { normalizeEmail } from "@/lib/access-policy";
import { requireAdminManager } from "@/lib/auth";
import { AdminForm } from "./AdminForm";

type Props = { searchParams: Promise<{ edit?: string | string[] }> };

export default async function AdminsPage({ searchParams }: Props) {
  const actor = await requireAdminManager();
  const [rows, grants, allInvitations] = await Promise.all([
    db.select().from(admins).orderBy(asc(admins.email)),
    db.select({ email: adminInvitations.email, id: invitations.id, slug: invitations.slug })
      .from(adminInvitations).innerJoin(invitations, eq(invitations.id, adminInvitations.invitationId)).orderBy(asc(invitations.slug)),
    db.select({ id: invitations.id, slug: invitations.slug }).from(invitations).orderBy(asc(invitations.slug)),
  ]);
  const grantsOf = (email: string) => grants.filter((g) => g.email === email);
  const edit = (await searchParams).edit;
  const editing = typeof edit === "string" ? rows.find((r) => r.email === normalizeEmail(edit)) : undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Kelola Admin</h1>
        <p className="text-sm text-neutral-600">
          Admin bisa mengedit, menerbitkan, dan mengelola tamu serta petugas pada undangan yang diizinkan. Perubahan dan pencabutan langsung berlaku.
        </p>
      </div>

      <ul className="divide-y rounded-lg border bg-white">
        <li className="flex flex-wrap items-center justify-between gap-2 p-4">
          <div>
            <p className="font-medium">Super admin{actor.role.isSuper && " (kamu)"}</p>
            <p className="text-sm text-neutral-600">Semua undangan · kelola admin · diatur di server, tidak bisa dicabut</p>
          </div>
        </li>
        {rows.length === 0 && <li className="p-4 text-neutral-600">Belum ada admin tambahan.</li>}
        {rows.map((row) => (
          <li key={row.email} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="break-all font-medium">{row.email}{row.email === actor.email && " (kamu)"}</p>
              <p className="text-sm text-neutral-600">
                {row.allInvitations ? "Semua undangan" : `Undangan: ${grantsOf(row.email).map((g) => `/${g.slug}`).join(", ") || "–"}`}
                {row.canManageAdmins && " · boleh kelola admin"}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href={`/dashboard/admins?edit=${encodeURIComponent(row.email)}`} className="btn-secondary">Ubah</Link>
              <form action={removeAdminAction.bind(null, row.email)}>
                <ConfirmButton message={`Cabut admin ${row.email}? Aksesnya langsung hilang.`} className="btn-danger">Cabut</ConfirmButton>
              </form>
            </div>
          </li>
        ))}
      </ul>

      {editing && <p><Link href="/dashboard/admins" className="text-sm underline">← Tambah admin baru</Link></p>}
      <AdminForm
        invitations={allInvitations}
        initial={editing && { email: editing.email, allInvitations: editing.allInvitations, canManageAdmins: editing.canManageAdmins, invitationIds: grantsOf(editing.email).map((g) => g.id) }}
      />
    </div>
  );
}

"use client";

import { useActionState, useState } from "react";
import { FormErrors } from "@/components/FormErrors";
import { saveAdminAction } from "@/features/admins/actions";

type Props = {
  invitations: { id: string; slug: string }[];
  initial?: { email: string; allInvitations: boolean; canManageAdmins: boolean; invitationIds: string[] };
};

export function AdminForm({ invitations, initial }: Props) {
  const [state, action, pending] = useActionState(saveAdminAction, { ok: false, errors: [] });
  const [scope, setScope] = useState(initial?.allInvitations === false ? "selected" : "all");
  return (
    <form action={action} key={initial?.email ?? "new"} className="space-y-4 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">{initial ? `Ubah admin ${initial.email}` : "Tambah admin"}</h2>
      <div>
        <label htmlFor="admin-email" className="label">Email (akun Google yang dipakai login)</label>
        <input id="admin-email" name="email" type="email" required defaultValue={initial?.email} readOnly={!!initial} className="input" />
      </div>
      <fieldset className="space-y-2">
        <legend className="label">Undangan yang boleh dikelola</legend>
        <label className="flex items-center gap-2"><input type="radio" name="scope" value="all" checked={scope === "all"} onChange={() => setScope("all")} /> Semua undangan (termasuk yang dibuat nanti)</label>
        <label className="flex items-center gap-2"><input type="radio" name="scope" value="selected" checked={scope === "selected"} onChange={() => setScope("selected")} /> Hanya undangan tertentu</label>
        {scope === "selected" && (
          <div className="ml-6 grid gap-1 sm:grid-cols-2">
            {invitations.length === 0 && <p className="text-sm text-neutral-500">Belum ada undangan.</p>}
            {invitations.map((inv) => (
              <label key={inv.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="invitationIds" value={inv.id} defaultChecked={initial?.invitationIds.includes(inv.id)} /> /{inv.slug}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="canManageAdmins" defaultChecked={initial?.canManageAdmins} className="mt-1" />
        <span>Boleh kelola admin lain <span className="block text-xs text-neutral-500">Bisa menambah, mengubah, dan mencabut admin lain (kecuali super admin).</span></span>
      </label>
      <FormErrors errors={state.errors} />
      {state.ok && <p role="status" className="text-sm text-green-700">Tersimpan.</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? "Menyimpan..." : "Simpan admin"}</button>
    </form>
  );
}

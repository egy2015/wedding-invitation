import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { connectDatabase } from "./client.ts";
import * as schema from "./schema.ts";
import { adminRole, canManageInvitation, hasDashboardAccess, listGuestInvitations } from "./access.ts";
import { isAdminEmail } from "../lib/access-policy.ts";

test("staff grants are normalized, scoped per invitation, revocable, and cannot confer admin rights", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "staff-access-"));
  const client = await connectDatabase({ SQLITE_PATH: join(directory, "test.sqlite") });
  t.after(() => { client.close(); rmSync(directory, { recursive: true, force: true }); });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle/sqlite" });
  const admin = { id: randomUUID(), email: "admin@example.test" };
  const staff = { id: randomUUID(), email: "helper@example.test" };
  const adminEmail = admin.email;
  const [first] = await db.insert(schema.invitations).values({ ownerId: admin.id, slug: "first-wedding", templateId: "classic", templateVersion: 1 }).returning();
  const [second] = await db.insert(schema.invitations).values({ ownerId: admin.id, slug: "second-wedding", templateId: "classic", templateVersion: 1 }).returning();
  await db.insert(schema.invitations).values({ ownerId: staff.id, slug: "old-other-owner", templateId: "classic", templateVersion: 1 });

  assert(isAdminEmail(" ADMIN@example.test ", adminEmail));
  assert(!isAdminEmail(staff.email, adminEmail));
  assert(!isAdminEmail(admin.email, ""));
  assert(await hasDashboardAccess(db, admin.email, adminEmail));
  assert(!await hasDashboardAccess(db, staff.email, adminEmail));
  assert.deepEqual(await listGuestInvitations(db, staff, adminEmail), [], "old ownership alone cannot bypass allowlist");
  assert.equal((await listGuestInvitations(db, admin, adminEmail)).length, 3, "super admin sees every invitation");

  await db.insert(schema.invitationStaff).values({ invitationId: first.id, email: staff.email });
  await db.insert(schema.invitationStaff).values({ invitationId: first.id, email: staff.email }).onConflictDoNothing();
  assert(await hasDashboardAccess(db, " Helper@Example.test ", adminEmail));
  assert.deepEqual((await listGuestInvitations(db, staff, adminEmail)).map(i => i.id), [first.id]);
  assert(!await hasDashboardAccess(db, "outsider@example.test", adminEmail));
  await assert.rejects(() => db.insert(schema.invitationStaff).values({ invitationId: second.id, email: "UPPER@example.test" }));
  await assert.rejects(() => db.insert(schema.invitationStaff).values({ invitationId: randomUUID(), email: staff.email }));

  await db.insert(schema.invitationStaff).values({ invitationId: second.id, email: staff.email });
  await db.delete(schema.invitationStaff).where(eq(schema.invitationStaff.invitationId, first.id));
  assert.deepEqual((await listGuestInvitations(db, staff, adminEmail)).map(i => i.id), [second.id]);
  await db.delete(schema.invitations).where(eq(schema.invitations.id, second.id));
  assert(!await hasDashboardAccess(db, staff.email, adminEmail), "cascade/revocation removes access immediately");
  assert.deepEqual(await listGuestInvitations(db, staff, adminEmail), []);
});

test("admin tambahan: cakupan semua/terpilih, izin kelola admin, dicabut langsung hilang", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "admin-roles-"));
  const client = await connectDatabase({ SQLITE_PATH: join(directory, "test.sqlite") });
  t.after(() => { client.close(); rmSync(directory, { recursive: true, force: true }); });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle/sqlite" });
  const superEmail = "boss@example.test";
  const [a] = await db.insert(schema.invitations).values({ ownerId: superEmail, slug: "nikah-a", templateId: "classic", templateVersion: 1 }).returning();
  const [b] = await db.insert(schema.invitations).values({ ownerId: superEmail, slug: "nikah-b", templateId: "elegan", templateVersion: 1 }).returning();

  const sup = await adminRole(db, " BOSS@example.test ", superEmail);
  assert.deepEqual(sup, { isSuper: true, allInvitations: true, canManageAdmins: true });

  await db.insert(schema.admins).values({ email: "rekan@example.test", allInvitations: true, canManageAdmins: true, createdBy: superEmail });
  await db.insert(schema.admins).values({ email: "klien@example.test", allInvitations: false, canManageAdmins: false, createdBy: superEmail });
  await db.insert(schema.adminInvitations).values({ email: "klien@example.test", invitationId: a.id });
  await assert.rejects(() => db.insert(schema.admins).values({ email: "Besar@Example.test", createdBy: superEmail }), "email harus dinormalisasi");

  const rekan = await adminRole(db, "rekan@example.test", superEmail);
  const klien = await adminRole(db, "klien@example.test", superEmail);
  assert.deepEqual(rekan, { isSuper: false, allInvitations: true, canManageAdmins: true });
  assert.deepEqual(klien, { isSuper: false, allInvitations: false, canManageAdmins: false });
  assert.equal(await adminRole(db, "orang@example.test", superEmail), null);

  assert(await canManageInvitation(db, "rekan@example.test", rekan, b.id));
  assert(await canManageInvitation(db, "klien@example.test", klien, a.id));
  assert(!await canManageInvitation(db, "klien@example.test", klien, b.id), "admin terbatas tidak bisa membuka undangan lain");
  assert(await hasDashboardAccess(db, "klien@example.test", superEmail));
  assert.deepEqual((await listGuestInvitations(db, { id: "klien@example.test", email: "klien@example.test" }, superEmail)).map((i) => i.id), [a.id]);
  assert.equal((await listGuestInvitations(db, { id: "rekan@example.test", email: "rekan@example.test" }, superEmail)).length, 2);

  await db.delete(schema.invitations).where(eq(schema.invitations.id, a.id));
  assert.equal((await db.select().from(schema.adminInvitations)).length, 0, "hak ikut terhapus bersama undangan");
  await db.delete(schema.admins).where(eq(schema.admins.email, "klien@example.test"));
  assert.equal(await adminRole(db, "klien@example.test", superEmail), null);
  assert(!await hasDashboardAccess(db, "klien@example.test", superEmail), "admin yang dicabut langsung kehilangan akses");
});

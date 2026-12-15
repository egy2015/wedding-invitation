// Template catalog managed in the RibuRupa CMS (menu "Template undangan"). The CMS may rename,
// recolor, reorder, or deactivate the seven code templates. When the CMS is unreachable the code
// defaults are used, so public invitations never break because of the CMS.
import { themes, withOverrides, type Theme, type ThemeId } from "./themes.ts";

export type CmsRow = { id?: unknown; name?: unknown; description?: unknown; active?: unknown; sort?: unknown; colors?: unknown };
export type CatalogEntry = { id: ThemeId; name: string; description: string; active: boolean; sort: number; theme: Theme };

const text = (value: unknown, max: number, fallback: string) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : fallback;

export function buildCatalog(rows: CmsRow[]): CatalogEntry[] {
  const byId = new Map(rows.filter((row) => typeof row?.id === "string").map((row) => [row.id as string, row]));
  return Object.values(themes).map((base, index) => {
    const row = byId.get(base.id);
    const name = text(row?.name, 60, base.name);
    const description = text(row?.description, 200, base.description);
    const colors = row?.colors && typeof row.colors === "object" ? row.colors as Record<string, unknown> : undefined;
    return {
      id: base.id as ThemeId,
      name, description,
      active: typeof row?.active === "boolean" ? row.active : true,
      sort: typeof row?.sort === "number" && Number.isFinite(row.sort) ? row.sort : index,
      theme: { ...withOverrides(base, colors), name, description },
    };
  }).sort((a, b) => a.sort - b.sort);
}

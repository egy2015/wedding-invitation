import "server-only";
import { buildCatalog, type CmsRow } from "@/templates/catalog";

async function fetchCmsRows(): Promise<CmsRow[]> {
  const base = process.env.CMS_URL;
  if (!base) return [];
  try {
    const response = await fetch(`${base.replace(/\/$/, "")}/api/invitation-templates`, {
      next: { revalidate: 60 }, signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return [];
    const body = await response.json();
    return Array.isArray(body?.templates) ? body.templates : [];
  } catch {
    return [];
  }
}

export async function getTemplateCatalog() {
  return buildCatalog(await fetchCmsRows());
}

/** Theme for rendering; inactive templates still render for invitations that already use them. */
export async function resolveTheme(templateId: string) {
  return (await getTemplateCatalog()).find((entry) => entry.id === templateId)?.theme ?? null;
}

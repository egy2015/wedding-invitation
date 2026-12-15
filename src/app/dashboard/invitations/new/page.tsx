import { requireAdmin } from "@/lib/auth";
import { getTemplateCatalog } from "@/lib/template-catalog";
import { NewInvitationForm } from "./NewInvitationForm";

export default async function NewInvitationPage() {
  await requireAdmin();
  const templateOptions = (await getTemplateCatalog()).filter((t) => t.active).map(({ id, name }) => ({ id, name }));
  return <NewInvitationForm templateOptions={templateOptions} />;
}

import { redirect } from "next/navigation";

// Old preview URL: forwards to the full-screen preview (keeps ?template=).
export default async function OldPreview({ params, searchParams }: {
  params: Promise<{ invitationId: string }>; searchParams: Promise<{ template?: string | string[] }>;
}) {
  const { invitationId } = await params;
  const { template } = await searchParams;
  redirect(`/preview/${encodeURIComponent(invitationId)}${typeof template === "string" ? `?template=${encodeURIComponent(template)}` : ""}`);
}

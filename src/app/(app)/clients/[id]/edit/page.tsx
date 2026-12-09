import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getClient, listCoaches } from "@/lib/dal";
import { PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";

export const metadata = { title: "Modifica cliente" };

export default async function EditClient({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const c = await getClient(admin, id);
  if (!c) notFound();
  const coaches = (await listCoaches(admin)).filter((x) => x.active || x.id === c.coachId);
  return (
    <>
      <PageHeader title={c.name} subtitle="Modifica anagrafica, coach, account pubblicitario e Instagram." />
      <ClientForm coaches={coaches} initial={{ id: c.id, name: c.name, adAccountId: c.adAccountId ?? "", adAccountName: c.adAccountName ?? "", igUserId: c.igUserId ?? "", igUsername: c.igUsername ?? "", igPictureUrl: c.igPictureUrl ?? "", coachId: c.coachId ?? "", recipients: c.recipients.join(", "), active: c.active, logoData: c.logoData }} />
    </>
  );
}

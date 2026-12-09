import { requireAdmin } from "@/lib/auth";
import { listCoaches } from "@/lib/dal";
import { PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";

export const metadata = { title: "Nuovo cliente" };

export default async function NewClient() {
  const admin = await requireAdmin();
  const coaches = (await listCoaches(admin)).filter((c) => c.active);
  return (
    <>
      <PageHeader title="Nuovo cliente" subtitle="Collega l'account pubblicitario: l'Instagram viene rilevato in automatico." />
      <ClientForm coaches={coaches} initial={{ name: "", adAccountId: "", adAccountName: "", igUserId: "", igUsername: "", igPictureUrl: "", coachId: "", recipients: "", active: true, logoData: null }} />
    </>
  );
}

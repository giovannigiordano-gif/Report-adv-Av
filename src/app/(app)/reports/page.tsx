import { Download } from "lucide-react";
import { requireActor } from "@/lib/auth";
import { listReports } from "@/lib/dal";
import { Badge, buttonClass, Card, PageHeader } from "@/components/ui";
import { formatRange } from "@/lib/dates";

export const metadata = { title: "Storico report" };

const statusBadge = { generated: ["Generato", "neutral"], sending: ["In invio", "warn"], sent: ["Inviato", "good"], failed: ["Invio fallito", "bad"] } as const;
const dt = (d: Date | null) => (d ? new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d) : "—");

export default async function ReportsPage() {
  const actor = await requireActor();
  const list = await listReports(actor);
  return (
    <>
      <PageHeader title="Storico report" subtitle="Ogni PDF generato o inviato, con stato e download." />
      {list.length === 0 ? <Card className="p-8 text-center text-sm text-slate">Nessun report ancora generato.</Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
            <thead className="bg-cream-soft text-left"><tr>{["Data", "Cliente", "Periodo", "Origine", "Stato", ""].map((h) => <th key={h} className="px-4 py-3 eyebrow !text-[0.62rem]">{h}</th>)}</tr></thead>
            <tbody>{list.map((r) => {
              const [label, tone] = statusBadge[r.status];
              return (
                <tr key={r.id} className="border-t border-line-soft align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-slate">{dt(r.createdAt)}</td>
                  <td className="px-4 py-3 font-semibold text-navy">{r.clientName}</td>
                  <td className="px-4 py-3">{formatRange(r.since, r.until)}</td>
                  <td className="px-4 py-3 text-slate">{r.trigger === "schedule" ? "Automatico" : "Manuale"}</td>
                  <td className="px-4 py-3"><Badge tone={tone}>{label}</Badge>{r.status === "sent" ? <p className="mt-1 text-[11px] text-mist">{dt(r.sentAt)} · {r.recipients.join(", ")}</p> : null}{r.error ? <p className="mt-1 max-w-[260px] text-[11px] text-negative">{r.error}</p> : null}</td>
                  <td className="px-4 py-3 text-right"><a href={`/api/reports/${r.id}/download`} className={buttonClass("outline", "sm")}><Download className="size-3.5" />PDF</a></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </Card>
      )}
    </>
  );
}

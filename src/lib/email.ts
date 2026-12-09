import { Resend } from "resend";
import { AGENCY } from "./agency";
import { formatRange } from "./dates";
import { colors as C } from "@/design/tokens";
import { getSender } from "./settings";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function reportEmailHtml(p: { clientName: string; since: string; until: string; coach: { name: string; email: string; phone: string | null } | null; highlights?: string[] }) {
  const range = formatRange(p.since, p.until);
  const coach = p.coach;
  return `<!doctype html><html lang="it"><body style="margin:0;background:${C.cream};font-family:Helvetica,Arial,sans-serif;color:${C.ink}">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};padding:24px 12px"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:${C.navy};padding:28px 32px"><div style="color:${C.gold};font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:700">Abbigliamento Vincente</div>
<div style="color:#fff;font-size:26px;font-weight:800;margin-top:10px;line-height:1.15">Report Performance<br>Meta Ads &amp; Instagram</div>
<div style="color:${C.sky};font-size:14px;margin-top:10px">${esc(p.clientName)} · ${esc(range)}</div></td></tr>
<tr><td style="padding:28px 32px;font-size:15px;line-height:1.6">
<p style="margin:0 0 14px">Buongiorno,</p>
<p style="margin:0 0 14px">in allegato trovi il report delle performance di <strong>${esc(p.clientName)}</strong> per il periodo <strong>${esc(range)}</strong>: risultati delle campagne Meta Ads, andamento di Instagram e l'analisi del tuo Sales Coach con le azioni consigliate.</p>
${p.highlights?.length ? `<ul style="padding-left:18px;margin:0 0 14px">${p.highlights.map((h) => `<li style="margin-bottom:4px">${esc(h)}</li>`).join("")}</ul>` : ""}
<p style="margin:0 0 20px">Per qualsiasi dubbio o per pianificare i prossimi passi, scrivici pure.</p>
<div style="background:${C.creamSoft};border-left:4px solid ${C.gold};padding:14px 16px;border-radius:6px;font-size:14px">
<strong>${esc(coach?.name ?? AGENCY.name)}</strong> · Sales Coach<br>
<a href="mailto:${esc(coach?.email ?? AGENCY.email)}" style="color:${C.royal}">${esc(coach?.email ?? AGENCY.email)}</a>${coach?.phone ? ` · ${esc(coach.phone)}` : ` · ${esc(AGENCY.phone)}`}</div>
</td></tr>
<tr><td style="padding:18px 32px;background:${C.creamSoft};font-size:11px;color:${C.mist};text-align:center">${esc(AGENCY.name)} · ${esc(AGENCY.claim)}<br>${esc(AGENCY.email)} · ${esc(AGENCY.phone)}<br>Documento riservato a ${esc(p.clientName)}</div></td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendReportEmail(p: {
  to: string[]; cc?: string[]; clientName: string; since: string; until: string; filename: string; pdf: Buffer;
  coach: { name: string; email: string; phone: string | null } | null; highlights?: string[];
}) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Invio email non configurato: manca RESEND_API_KEY.");
  if (!p.to.length) throw new Error("Nessun destinatario configurato per questo cliente.");
  const sender = await getSender();
  const resend = new Resend(key);
  const { error } = await resend.emails.send({
    from: sender.from, to: p.to, cc: p.cc?.length ? p.cc : undefined,
    replyTo: p.coach?.email ?? sender.replyTo,
    subject: `Report Performance Meta Ads & Instagram · ${p.clientName} · ${formatRange(p.since, p.until)}`,
    html: reportEmailHtml(p),
    attachments: [{ filename: p.filename, content: p.pdf }],
  });
  if (error) throw new Error(`Resend: ${error.message}`);
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const parseEmails = (raw: string) => [...new Set(raw.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];

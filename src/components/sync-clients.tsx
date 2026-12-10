"use client";
import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { syncClientsAction } from "@/app/actions/admin";
import { Button } from "@/components/ui";
import { BusyIcon } from "@/components/orb";

export function SyncClientsButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="outline" disabled={pending} aria-busy={pending} onClick={() => start(async () => {
        setMsg(null);
        const r = await syncClientsAction();
        setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: r.ok ?? "Fatto." });
      })}>
        <BusyIcon busy={pending} state="connecting" icon={<RefreshCw className="size-4" />} />{pending ? "Sincronizzo…" : "Sincronizza da Meta"}
      </Button>
      {msg ? <p role="status" className={`max-w-xs text-right text-xs ${msg.ok ? "text-positive" : "text-negative"}`}>{msg.text}</p> : null}
    </div>
  );
}

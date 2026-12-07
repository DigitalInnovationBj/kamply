"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { IconLoader2, IconRefresh } from "@tabler/icons-react";
import { recheckQuality } from "@/app/actions/admin";

export function RecheckQuality({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await recheckQuality(id);
        setBusy(false);
        if (!r.ok) return void toast.error(r.error);
        toast.success("Contrôle relancé.");
        router.refresh();
      }}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-[13px] font-bold hover:bg-white hover:text-black disabled:opacity-60"
    >
      {busy ? <IconLoader2 size={15} className="animate-spin" /> : <IconRefresh size={15} />} Relancer
    </button>
  );
}

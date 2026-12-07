"use client";

import { IconAlertTriangle, IconCheck, IconChevronRight, IconLoader2, IconShieldCheck, IconX } from "@tabler/icons-react";
import { reportVerdict, type QualityReport, type QualityStep } from "@/lib/quality";
import { formatDate } from "@/lib/campaigns";
import { cn } from "@/lib/utils";

const ICON = { ok: IconCheck, warn: IconAlertTriangle, error: IconX } as const;
const DOT = { ok: "bg-[#18cccd] text-black", warn: "bg-primary text-black", error: "bg-destructive text-white" } as const;
const VERDICT = { ok: "bg-[#18cccd] text-black", warn: "bg-primary text-black", error: "bg-destructive text-white" } as const;

/** Rapport du contrôle de cohérence : verdict, puis chaque point (erreurs, conseils, validés). */
export function QualityReportView({
  report,
  loading,
  onFix,
  title = "Contrôle de la campagne",
  action,
}: {
  report: QualityReport | null;
  loading?: boolean;
  onFix?: (step: QualityStep) => void;
  title?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-[24px] bg-black p-5 text-[#f5f5f3] sm:p-6" aria-label={title} aria-busy={loading}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid size-10 flex-none place-items-center rounded-2xl bg-white/10" aria-hidden="true">
            <IconShieldCheck size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] font-black tracking-[-0.02em]">{title}</h2>
            <p className="text-[12.5px] text-[#a3a3a0]">
              {loading ? "Lecture de votre page et vérification des règles Google et Meta…" : report ? `Vérifié le ${formatDate(report.checkedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Pas encore vérifiée."}
            </p>
          </div>
        </div>
        {((report && !loading) || action) && (
          <div className="flex flex-wrap items-center gap-2">
            {report && !loading && <span className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-extrabold", VERDICT[reportVerdict(report).tone])}>{reportVerdict(report).label}</span>}
            {action}
          </div>
        )}
      </div>

      {loading ? (
        <ul className="mt-5 grid gap-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl bg-white/[.06] px-3.5 py-3">
              <IconLoader2 size={18} className="animate-spin text-[#a3a3a0]" style={{ animationDelay: `${i * 120}ms` }} />
              <span className="h-3 rounded-full bg-white/10" style={{ width: `${60 - i * 9}%` }} />
            </li>
          ))}
        </ul>
      ) : report ? (
        <ul className="mt-5 grid gap-2">
          {report.items.map((it, i) => {
            const I = ICON[it.level];
            return (
              <li key={i} className="qc-item flex items-start gap-3 rounded-2xl bg-white/[.06] px-3.5 py-3" style={{ animationDelay: `${i * 70}ms` }}>
                <span className={cn("mt-0.5 grid size-6 flex-none place-items-center rounded-full", DOT[it.level])} aria-hidden="true">
                  <I size={14} stroke={3} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className={cn("text-[14.5px] font-bold", it.level === "ok" && "text-[#d4d4d0]")}>
                    <span className="sr-only">{it.level === "error" ? "À corriger : " : it.level === "warn" ? "Conseil : " : "Validé : "}</span>
                    {it.title}
                  </div>
                  {it.detail && <p className="mt-0.5 text-[13px] leading-relaxed text-[#a3a3a0]">{it.detail}</p>}
                </div>
                {onFix && it.level !== "ok" && (
                  <button type="button" onClick={() => onFix(it.step)} className="inline-flex h-8 flex-none items-center gap-0.5 rounded-full bg-white/10 pl-3 pr-2 text-[12.5px] font-bold hover:bg-white hover:text-black">
                    Corriger <IconChevronRight size={14} stroke={2.6} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

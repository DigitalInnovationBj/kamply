/** Types partagés du contrôle de cohérence (client et serveur). */
export type QualityStep = "canal" | "objectif" | "zone" | "annonce" | "formule";
export type QualityItem = { level: "ok" | "warn" | "error"; step: QualityStep; title: string; detail?: string };
export type QualityReport = { items: QualityItem[]; errors: number; warnings: number; checkedAt: string };

export function readReport(v: unknown): QualityReport | null {
  if (!v || typeof v !== "object" || !Array.isArray((v as QualityReport).items)) return null;
  return v as QualityReport;
}

export function reportVerdict(r: QualityReport) {
  if (r.errors) return { tone: "error" as const, label: `${r.errors} point${r.errors > 1 ? "s" : ""} à corriger` };
  if (r.warnings) return { tone: "warn" as const, label: `Prête à diffuser · ${r.warnings} conseil${r.warnings > 1 ? "s" : ""}` };
  return { tone: "ok" as const, label: "Prête à diffuser" };
}

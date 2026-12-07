import "server-only";
import { db } from "@/lib/db";
import { readTargeting } from "@/lib/targeting";
import { runQualityCheck } from "./quality";
import type { QualityReport } from "@/lib/quality";

/** Rejoue le contrôle de cohérence sur une campagne enregistrée et stocke le rapport. */
export async function checkStoredCampaign(id: string): Promise<QualityReport | null> {
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) return null;
  const targeting = readTargeting(c.targeting) ?? { countries: [{ code: "FR", mode: "all" as const, cities: [] }] };
  const report = await runQualityCheck({
    channel: c.channel,
    objective: c.objective,
    headline: c.headline,
    description: c.description,
    landingUrl: c.landingUrl,
    keywords: c.keywords,
    targeting,
    plan: c.plan,
    image: c.imageUrl && c.imagePublicId ? { url: c.imageUrl, publicId: c.imagePublicId } : null,
  });
  await db.campaign.update({ where: { id }, data: { qualityReport: report, qualityCheckedAt: new Date() } });
  return report;
}


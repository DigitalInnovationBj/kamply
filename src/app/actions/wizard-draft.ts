"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

/** Enregistre la saisie en cours de « Nouvelle campagne » (reprise au retour, sans limite de durée). */
export async function saveWizardDraft(data: unknown): Promise<{ ok: boolean; savedAt?: string }> {
  const s = await getSession();
  if (!s) return { ok: false };
  const json = JSON.stringify(data ?? {});
  if (json.length > 30_000) return { ok: false };
  const parsed = z.record(z.string(), z.unknown()).safeParse(data);
  if (!parsed.success) return { ok: false };
  const d = await db.wizardDraft.upsert({
    where: { userId: s.user.id },
    update: { data: parsed.data as object },
    create: { userId: s.user.id, data: parsed.data as object },
  });
  return { ok: true, savedAt: d.updatedAt.toISOString() };
}

/** Efface la saisie en cours (« Recommencer »). */
export async function clearWizardDraft(): Promise<{ ok: boolean }> {
  const s = await getSession();
  if (!s) return { ok: false };
  await db.wizardDraft.deleteMany({ where: { userId: s.user.id } });
  return { ok: true };
}

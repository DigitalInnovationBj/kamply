import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { readLanding, SiteReadError } from "./site-reader";
import { cloudinaryReady } from "./cloudinary";
import { countryName, type Targeting } from "@/lib/targeting";
import type { QualityItem, QualityReport, QualityStep } from "@/lib/quality";

export type QualityInput = {
  channel: "GOOGLE" | "META";
  objective: string;
  headline: string;
  description: string;
  landingUrl: string;
  keywords: string[];
  targeting: Targeting;
  plan: string;
  image?: { url: string; publicId: string } | null;
};

const STOP = new Set(
  "les des une un le la de du et en au aux pour par sur avec dans vos votre nos notre est sont plus que qui ou the and for with your our you are a to of in on at".split(" "),
);

/** Langues principales des pays ciblés (pour repérer un site dans une autre langue). */
const LANGS: Record<string, string[]> = {
  FR: ["fr"], BE: ["fr", "nl", "de"], CH: ["fr", "de", "it"], LU: ["fr", "de", "lb"], MC: ["fr"], CA: ["fr", "en"], US: ["en"], GB: ["en"], IE: ["en"],
  DE: ["de"], AT: ["de"], NL: ["nl"], ES: ["es"], PT: ["pt"], IT: ["it"], BR: ["pt"], MX: ["es"], AR: ["es"], CL: ["es"], CO: ["es"], PE: ["es"],
  PL: ["pl"], SE: ["sv"], NO: ["no", "nb"], DK: ["da"], FI: ["fi"], GR: ["el"], CZ: ["cs"], RO: ["ro"], HU: ["hu"], TR: ["tr"], JP: ["ja"], KR: ["ko"], CN: ["zh"],
  SN: ["fr"], CI: ["fr"], BJ: ["fr"], TG: ["fr"], BF: ["fr"], ML: ["fr"], NE: ["fr"], GN: ["fr"], CM: ["fr", "en"], GA: ["fr"], CG: ["fr"], CD: ["fr"], MA: ["fr", "ar"],
  DZ: ["fr", "ar"], TN: ["fr", "ar"], MG: ["fr"], RE: ["fr"], GP: ["fr"], MQ: ["fr"], GF: ["fr"], NC: ["fr"], PF: ["fr"], AU: ["en"], NZ: ["en"], NG: ["en"], GH: ["en"],
  KE: ["en"], ZA: ["en"], IN: ["en"], SG: ["en"], AE: ["ar", "en"],
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w));
/** Racine grossière : « bouquets » et « bouquet » se retrouvent. */
const stem = (w: string) => w.replace(/(es|s|x)$/, "").slice(0, 7);
const has = (haystack: string, w: string) => haystack.includes(stem(w));

const EMOJI = /\p{Extended_Pictographic}/u;
const PHONE = /(\+|00)?\d[\d .-]{7,}\d/;
const URL_IN_TEXT = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|fr|net|org|io|be|ch|ca|site)\b/i;
const PROMISES: [RegExp, string][] = [
  [/garanti/i, "« garanti »"],
  [/100\s?%/i, "« 100 % »"],
  [/\bn\s?°\s?1\b|num[ée]ro\s?1\b/i, "« n°1 »"],
  [/\ble meilleur\b|\bla meilleure\b|\bles meilleur/i, "« le meilleur »"],
  [/\bgratuit/i, "« gratuit »"],
  [/\bmiracle|\brévolutionnaire/i, "un superlatif"],
];

function capsRatio(s: string) {
  const ws = s.split(/\s+/).filter((w) => w.replace(/[^\p{L}]/gu, "").length >= 4);
  if (!ws.length) return 0;
  return ws.filter((w) => w === w.toUpperCase() && /\p{Lu}/u.test(w)).length / ws.length;
}

export async function runQualityCheck(c: QualityInput): Promise<QualityReport> {
  const items: QualityItem[] = [];
  const add = (level: QualityItem["level"], step: QualityStep, title: string, detail?: string) => items.push({ level, step, title, detail });
  const google = c.channel === "GOOGLE";
  const cities = c.targeting.countries.flatMap((x) => (x.mode === "cities" ? x.cities : []));

  // ---------- Page de destination
  let page: Awaited<ReturnType<typeof readLanding>> | null = null;
  try {
    page = await readLanding(c.landingUrl);
    add("ok", "annonce", "Page de destination accessible", page.url.replace(/^https?:\/\//, ""));
    if (!page.https) add("warn", "annonce", "Page non sécurisée (http)", "Google et Meta pénalisent les pages sans https, et les visiteurs voient un avertissement.");
  } catch (e) {
    const why = e instanceof SiteReadError ? e.message : "La page ne répond pas.";
    add("error", "annonce", "Page de destination inaccessible", why);
  }

  if (page) {
    const titleWords = words(c.headline);
    const found = titleWords.filter((w) => has(page!.text, w));
    if (titleWords.length && !found.length) add("warn", "annonce", "Le titre ne reprend rien de la page", "Google juge la pertinence entre l'annonce et la page : reprenez un mot de votre page dans le titre.");
    else add("ok", "annonce", "Titre cohérent avec la page");

    if (google && c.keywords.length) {
      const missing = c.keywords.filter((k) => !words(k).some((w) => has(page!.text, w)));
      const ratio = missing.length / c.keywords.length;
      if (ratio > 0.5) add("warn", "zone", `${missing.length} mots-clés absents de la page`, `Par exemple : ${missing.slice(0, 3).join(", ")}. Plus la page en parle, moins le clic coûte cher.`);
      else add("ok", "zone", "Mots-clés présents sur la page");
    }

    if (c.objective === "Recevoir des appels" && !page.hasPhone) add("warn", "annonce", "Aucun numéro de téléphone sur la page", "L'objectif est de recevoir des appels : affichez un numéro cliquable sur la page de destination.");

    if (page.lang) {
      const off = c.targeting.countries.filter((x) => LANGS[x.code] && !LANGS[x.code].includes(page!.lang!));
      if (off.length) add("warn", "zone", "Langue du site différente de certains pays", `Votre page est en « ${page.lang} » mais vous visez ${off.map((x) => countryName(x.code)).join(", ")}.`);
    }
  }

  // ---------- Textes de l'annonce
  const text = `${c.headline} ${c.description}`;
  const textIssues = items.length;
  if (capsRatio(c.headline) > 0.5 || capsRatio(c.description) > 0.4) add("error", "annonce", "Trop de majuscules", "Google et Meta refusent les annonces écrites en capitales. Écrivez en minuscules avec une majuscule initiale.");
  if (/!{2,}|\?{2,}/.test(text)) add("error", "annonce", "Ponctuation répétée", "Supprimez les « !! » ou « ?? » : c'est un motif de refus.");
  else if (google && c.headline.includes("!")) add("error", "annonce", "Point d'exclamation dans le titre", "Google n'accepte pas de point d'exclamation dans les titres.");
  if (EMOJI.test(text)) add(google ? "error" : "warn", "annonce", "Émoji dans l'annonce", google ? "Google refuse les émojis dans les annonces." : "Avec modération sur Meta : un émoji au plus.");
  if (PHONE.test(text)) add(google ? "error" : "warn", "annonce", "Numéro de téléphone dans le texte", google ? "Google l'interdit dans le texte : il s'ajoute en extension d'appel par notre équipe." : "Préférez un bouton d'appel, ajouté par notre équipe.");
  if (URL_IN_TEXT.test(text)) add("warn", "annonce", "Adresse web dans le texte", "Inutile : le lien de destination s'affiche déjà avec l'annonce.");
  const promises = PROMISES.filter(([re]) => re.test(text)).map(([, l]) => l);
  if (promises.length) add("warn", "annonce", "Promesse à justifier", `${promises.join(", ")} : Google et Meta peuvent refuser l'annonce si ce n'est pas démontré sur votre page.`);
  if (norm(c.description).includes(norm(c.headline)) && c.headline.length > 15) add("warn", "annonce", "La description répète le titre", "Utilisez la description pour un argument de plus : délai, garantie réelle, avis…");
  if (items.length === textIssues) add("ok", "annonce", "Textes conformes aux règles publicitaires");

  // ---------- Mots-clés (Google)
  if (google) {
    const before = items.length;
    const seen = new Map<string, number>();
    c.keywords.forEach((k) => seen.set(norm(k).trim(), (seen.get(norm(k).trim()) ?? 0) + 1));
    const dups = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
    if (dups.length) add("warn", "zone", "Mots-clés en double", dups.slice(0, 3).join(", "));
    const vague = c.keywords.filter((k) => k.trim().split(/\s+/).length === 1);
    if (vague.length) add("warn", "zone", "Mots-clés trop vagues", `${vague.slice(0, 4).join(", ")} : un seul mot attire des clics peu qualifiés. Précisez (ex. « ${vague[0]} lyon »).`);
    const long = c.keywords.filter((k) => k.trim().split(/\s+/).length > 5);
    if (long.length) add("warn", "zone", "Mots-clés trop longs", `${long[0]} : presque personne ne tape une requête aussi longue.`);
    const hw = words(c.headline).map(stem);
    if (c.keywords.length && hw.length && !c.keywords.some((k) => words(k).some((w) => hw.includes(stem(w))))) add("warn", "annonce", "Aucun mot-clé dans le titre", "Reprendre votre mot-clé principal dans le titre améliore le taux de clic.");
    if (cities.length && !c.keywords.some((k) => cities.some((v) => norm(k).includes(norm(v.name))))) add("warn", "zone", "Ville absente des mots-clés", `Votre zone est locale (${cities.map((v) => v.name).join(", ")}) : ajoutez des mots-clés avec la ville.`);
    if (items.length === before) add("ok", "zone", "Mots-clés bien construits");
  }

  // ---------- Zones
  const before = items.length;
  const wide = cities.filter((v) => v.radiusKm > 50);
  if (wide.length) add("warn", "zone", "Rayon très large", `${wide.map((v) => `${v.name} ${v.radiusKm} km`).join(", ")} : au-delà de 50 km, le budget se dilue pour un commerce local.`);
  if (c.targeting.countries.length > 4 && (c.plan === "STANDARD" || c.plan === "BASIC")) add("warn", "zone", "Beaucoup de pays pour cette formule", `${c.targeting.countries.length} pays : le budget sera très réparti. Concentrez-vous sur 1 à 3 pays ou choisissez une formule supérieure.`);
  if (items.length === before) add("ok", "zone", "Zone de diffusion cohérente");

  // ---------- Visuel
  if (c.channel === "META") {
    if (!c.image) add("error", "annonce", "Visuel manquant", "Un visuel est obligatoire sur Facebook et Instagram.");
    else if (cloudinaryReady()) {
      try {
        const r = await cloudinary.api.resource(c.image.publicId);
        const ratio = r.width / r.height;
        if (r.width < 600) add("warn", "annonce", "Visuel trop petit", `${r.width} × ${r.height} px : utilisez au moins 1080 px de large pour une image nette.`);
        else if (ratio < 0.75 || ratio > 1.3) add("warn", "annonce", "Format du visuel peu adapté", `${r.width} × ${r.height} px : préférez un format carré (1:1) ou portrait (4:5).`);
        else add("ok", "annonce", "Visuel au bon format", `${r.width} × ${r.height} px`);
      } catch {
        add("ok", "annonce", "Visuel ajouté");
      }
    } else add("ok", "annonce", "Visuel ajouté");
  } else if (c.image) add("ok", "annonce", "Visuel ajouté");

  const errors = items.filter((i) => i.level === "error").length;
  const warnings = items.filter((i) => i.level === "warn").length;
  // Erreurs d'abord, puis conseils, puis points validés.
  const order = { error: 0, warn: 1, ok: 2 } as const;
  items.sort((a, b) => order[a.level] - order[b.level]);
  return { items, errors, warnings, checkedAt: new Date().toISOString() };
}

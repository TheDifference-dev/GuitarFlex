import type { Sutun } from "@/components/SiteHeader";
import { getCourse, getCourses } from "./courses";
import type { Course } from "@/content/types";
import { GRUP_ADI, kursGrubu, type KursGrubu } from "./katalog";

/** "Blues: Shuffle Comping, …" → "Blues" (alt başlıkta kısa ad) */
const kisaAd = (t: string) => t.split(":")[0].trim();

let onbellek: { zaman: number; veri: Promise<Sutun[]> } | null = null;

/**
 * Üst menünün Kurslar paneli: alt başlıklar Tüm Kurslar sayfasının gruplarıyla aynı (04.12.2026, Arda: "akorlar ve günlük
 * ısınma, elektro gitar teknikleri, stiller alt başlık olsun"). Her başlık sayfadaki gruba kayar (#grup-akor …); altındakiler
 * o grubun kursları, Stiller'de stil bölümleri (#bolum-1.1). İçerik paketi her istekte okunmasın diye bir dakika bellekte tutulur.
 */
export function getKursMenusu(): Promise<Sutun[]> {
  if (onbellek && Date.now() - onbellek.zaman < 60_000) return onbellek.veri;
  const veri = kur().catch((e) => {
    onbellek = null;
    throw e;
  });
  onbellek = { zaman: Date.now(), veri };
  return veri;
}

const kartAdi = (c: Course) => (c.cardTitle ?? c.title).replace(/\s*\(Yeni\)$/, "");

async function kur(): Promise<Sutun[]> {
  const [kurslar, stil] = await Promise.all([getCourses(), getCourse("gf-stiller")]);
  const grup = (g: KursGrubu) => kurslar.filter((c) => kursGrubu(c) === g);
  return [
    {
      baslik: GRUP_ADI.akor,
      href: "/kurslar#grup-akor",
      items: [
        ...grup("akor").map((c) => ({ href: `/calis/${c.slug}`, label: kartAdi(c), not: `${c.sections.length} bölüm` })),
        { href: "/rutin#isinma", label: "Bugünün ısınması", not: "10 dk" },
      ],
    },
    {
      baslik: GRUP_ADI.elektro,
      href: "/kurslar#grup-elektro",
      items: grup("elektro").map((c) => ({ href: `/calis/${c.slug}`, label: kartAdi(c) })),
    },
    {
      baslik: GRUP_ADI.ileri,
      href: "/kurslar#grup-ileri",
      items: (stil?.sections ?? []).flatMap((s) => s.chapters.map((ch) => ({ href: `/calis/gf-stiller#bolum-${ch.code}`, label: kisaAd(ch.title), not: ch.level }))),
    },
  ];
}

import type { Sutun } from "@/components/SiteHeader";
import { getCourse, getCourses } from "./courses";
import { kursGrubu } from "./katalog";

/** "Blues: Shuffle Comping, …" → "Blues" (alt başlıkta kısa ad) */
const kisaAd = (t: string) => t.split(":")[0].trim();

let onbellek: { zaman: number; veri: Promise<Sutun[]> } | null = null;

/**
 * Üst menünün Kurslar paneli (04.12.2026, Arda: "Kurslar'ın üstüne gelince akorlar, günlük ısınma, elektro gitar
 * teknikleri, stiller olsun; alt başlıklar olsun"). Alt başlıklar içerikten gelir: Akorlar ve Isınma Kütüphanesi'nin
 * bölümleri, elektro teknik kursları, Stiller'in alt bölümleri. Bölüm bağlantıları kurs sayfasında o bölüme kayar
 * (#bolum-s1, #bolum-1.1). İçerik paketi her istekte okunmasın diye bir dakika bellekte tutulur.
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

async function kur(): Promise<Sutun[]> {
  const [kurslar, akor, isinma, stil] = await Promise.all([getCourses(), getCourse("akorlar"), getCourse("kromatik-isinma"), getCourse("gf-stiller")]);
  const bolumler = (slug: string, c: typeof akor) => (c?.sections ?? []).map((s) => ({ href: `/calis/${slug}#bolum-s${s.number}`, label: s.title }));
  return [
    { baslik: "Akorlar", href: "/calis/akorlar", items: bolumler("akorlar", akor) },
    {
      baslik: "Günlük Isınma",
      href: "/calis/kromatik-isinma",
      items: [{ href: "/rutin#isinma", label: "Bugünün ısınması", not: "10 dk" }, ...bolumler("kromatik-isinma", isinma)],
    },
    {
      baslik: "Elektro Gitar Teknikleri",
      href: "/kurslar#grup-elektro",
      items: kurslar.filter((c) => kursGrubu(c) === "elektro").map((c) => ({ href: `/calis/${c.slug}`, label: (c.cardTitle ?? c.title).replace(/\s*\(Yeni\)$/, "") })),
    },
    {
      baslik: "Stiller",
      href: "/calis/gf-stiller",
      items: (stil?.sections ?? []).flatMap((s) => s.chapters.map((ch) => ({ href: `/calis/gf-stiller#bolum-${ch.code}`, label: kisaAd(ch.title), not: ch.level }))),
    },
  ];
}

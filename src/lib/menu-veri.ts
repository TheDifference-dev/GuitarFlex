import type { Chapter, Course } from "@/content/types";
import { BACKINGS, TURLER } from "@/content/dogaclama";
import { songUrl } from "@/content/sarkilar";
import { ARMONI_UNITELERI, OKUMA_KONULARI, SEVIYELER } from "@/content/teori/mufredat";
import { getCourse, getCourses } from "./courses";
import { dersAdresi, kursGrubu, type KursGrubu } from "./katalog";
import { getLibrary } from "./kutuphane";
import type { Bag, Grup, MenuIcerigi } from "./menu-tipleri";
import { getPopularSongs } from "./songs";
import { getYol } from "./yollar";

/** "Blues: Shuffle Comping, …" → "Blues" (alt başlıkta kısa ad) */
const kisaAd = (t: string) => t.split(":")[0].trim();
/** Uzun ders adı ("Tek Nota Funk: Am7 – D9 Üstünde …") menüde iki noktadan öncesi; aynı bölümde aynı kısa ad varsa tam ad */
const kisaDers = (t: string, kardesler: { title: string }[]) => (kardesler.filter((l) => kisaAd(l.title) === kisaAd(t)).length > 1 ? t : kisaAd(t));
const kartAdi = (c: Course) => (c.cardTitle ?? c.title).replace(/\s*\(Yeni\)$/, "");
const dersSayisi = (c: Course) => c.sections.reduce((n, s) => n + s.chapters.reduce((m, ch) => m + ch.lessons.length, 0), 0);

let onbellek: { zaman: number; veri: Promise<MenuIcerigi> } | null = null;

/**
 * Üst menünün içeriği (04.12.2026, Arda: "ana başlıklardan alt başlıklara, alt başlıklardan da egzersiz olur armoni olur
 * teori olur, direkt içeriğe erişilsin"): her alt başlığın öğeleri ve her öğenin içeriği, doğrudan derse giden bağlantılar.
 * İçerik paketinden kurulur; yeni ders eklenince menü kendiliğinden güncellenir. Her istekte okunmasın diye bir dakika bellekte.
 */
export function getMenuIcerigi(): Promise<MenuIcerigi> {
  if (onbellek && Date.now() - onbellek.zaman < 60_000) return onbellek.veri;
  const veri = kur().catch((e) => {
    onbellek = null;
    throw e;
  });
  onbellek = { zaman: Date.now(), veri };
  return veri;
}

/**
 * Kursun içeriği (Akorlar, Isınma Kütüphanesi: iki kurs, panelde geniş yer var): her bölüm bir grup, altında alt bölümler; bağlantı alt bölümün ilk dersini açar. Aynı adı art arda
 * taşıyan alt bölümler (ör. Slide 1.1–1.4) tek satırda; bölüm sınavı "Geçiş sınavı" / "Tamamlama sınavı".
 */
function kursIcerigi(c: Course): Grup[] {
  return c.sections
    .map((s) => {
      const items: Bag[] = [];
      let onceki: { ad: string; bag: Bag; ilk: Chapter } | null = null;
      for (const ch of s.chapters) {
        if (!ch.lessons.length) continue;
        const sinav = /\.S$/.test(ch.code);
        const ad = sinav ? (/Tamamlama/i.test(ch.title) ? "Tamamlama sınavı" : "Geçiş sınavı") : ch.title;
        if (onceki && !sinav && onceki.ad === ad) {
          onceki.bag.not = `${onceki.ilk.code}–${ch.code}`;
          continue;
        }
        const bag: Bag = { href: dersAdresi(c.slug, ch.lessons[0].id), label: ad, not: sinav ? undefined : ch.code };
        items.push(bag);
        onceki = { ad, bag, ilk: ch };
      }
      return { baslik: s.title, href: `/calis/${c.slug}#bolum-s${s.number}`, items };
    })
    .filter((g) => g.items.length);
}

/** Kursun bölümleri tek listede (12 elektro kursu panelde yan yana sığsın): bölüm adı → bölümün ilk dersi */
function kursBolumleri(c: Course): Grup[] {
  const items = c.sections.flatMap((s) => {
    const ilk = s.chapters.find((ch) => ch.lessons.length)?.lessons[0];
    const n = s.chapters.reduce((m, ch) => m + ch.lessons.length, 0);
    return ilk ? [{ href: dersAdresi(c.slug, ilk.id), label: s.title, not: `${n} ders` }] : [];
  });
  return [{ items }];
}

async function kur(): Promise<MenuIcerigi> {
  const [kurslar, stil, sarkilar, kutuphane, ...yollar] = await Promise.all([
    getCourses(),
    getCourse("gf-stiller"),
    getPopularSongs(),
    getLibrary().catch(() => []),
    getYol("ritim"),
    getYol("klavye"),
    getYol("kulak"),
  ]);
  const [ritim, klavye, kulak] = yollar;
  const grup = (g: KursGrubu, ic: (c: Course) => Grup[]): Bag[] =>
    kurslar.filter((c) => kursGrubu(c) === g).map((c) => ({ href: `/calis/${c.slug}`, label: kartAdi(c), not: `${dersSayisi(c)} ders`, ic: ic(c) }));
  /** Yolun bir bölümünün ilk adımı */
  const ilkAdim = (yol: typeof ritim, bolum: number) => yol?.adimlar.find((a) => a.bolum === bolum);
  const pratik = (slug: string, yol: typeof ritim): Bag | null =>
    yol
      ? {
          href: `/teori/yol/${slug}`,
          label: yol.ad,
          not: `${yol.adimlar.length} adım`,
          ic: [
            {
              items: yol.bolumler.flatMap((b) => {
                const a = ilkAdim(yol, b.no);
                const n = yol.adimlar.filter((x) => x.bolum === b.no).length;
                return a ? [{ href: `/teori/yol/${slug}/${encodeURIComponent(a.kod)}`, label: b.ad, not: `${n} adım` }] : [];
              }),
            },
          ],
        }
      : null;

  const rehber = sarkilar.filter((s) => s.rehber && !s.tags.includes("Akustik")).sort((a, b) => a.rehber!.adim - b.rehber!.adim);

  return {
    "kurslar/akor": grup("akor", kursIcerigi),
    "kurslar/elektro": grup("elektro", kursBolumleri),
    "kurslar/stiller": (stil?.sections ?? []).flatMap((s) =>
      s.chapters.map((ch) => ({
        href: `/calis/gf-stiller#bolum-${ch.code}`,
        label: kisaAd(ch.title),
        not: ch.level ?? s.level,
        ic: [{ items: ch.lessons.map((l) => ({ href: dersAdresi("gf-stiller", l.id), label: kisaDers(l.title, ch.lessons) })) }],
      })),
    ),
    "teori/kitaplar": [
      {
        href: "/teori/armoni",
        label: "Armoni",
        not: `${ARMONI_UNITELERI.length} ünite`,
        ic: [{ items: ARMONI_UNITELERI.map((u) => ({ href: `/teori/${u.dersler[0]}`, label: u.ad, not: `${u.dersler.length} ders${u.sinav.length ? " · sınav" : ""}` })) }],
      },
      {
        href: "/teori/nota-okuma",
        label: "Nota Okuma",
        not: `${OKUMA_KONULARI.length} konu`,
        ic: [{ items: OKUMA_KONULARI.map((k) => ({ href: `/teori/${k.dersler[0]}`, label: k.ad, not: `${k.dersler.length} ders · alıştırma` })) }],
      },
      { href: "/sap-gezgini", label: "Sap Gezgini", not: "serbest çalışma" },
    ],
    "teori/pratik": [pratik("ritim", ritim), pratik("klavye", klavye), pratik("kulak", kulak)].filter((b): b is Bag => !!b),
    "teori/dersler": SEVIYELER.map((s) => ({
      href: `/teori#seviye-${s.no}`,
      label: s.ad,
      not: `${s.uniteler.reduce((n, u) => n + u.dersler.length, 0)} ders`,
      ic: [{ items: s.uniteler.flatMap((u) => u.dersler.map((d) => ({ href: `/teori/${d.slug}`, label: d.baslik }))) }],
    })),
    "sarkilar/rehber": rehber.map((s) => ({ href: songUrl(s), label: s.title, not: s.artist, songsterr: true })),
    "sarkilar/dogaclama": TURLER.map((t) => {
      const liste = BACKINGS.filter((b) => b.tur === t);
      return {
        href: `/sarkilar/dogaclama#${t.toLocaleLowerCase("tr")}`,
        label: t,
        not: `${liste.length} eşlik`,
        ic: [{ items: liste.map((b) => ({ href: `/sarkilar/dogaclama/${b.slug}`, label: b.title, not: `${b.bpm} BPM` })) }],
      };
    }),
    "sarkilar/tab": [
      ...kutuphane.map((s) => ({ href: `/kutuphane/${s.slug}`, label: s.title, not: s.genre })),
      { href: "/oynatici", label: "Arşivim", not: "kendi dosyaların" },
    ],
  };
}

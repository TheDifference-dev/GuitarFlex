// Sadece sunucu tarafında: Bugün sayfası ve ana sayfadaki "Bugünkü planın" kartı için ortak veri.
import { BACKINGS } from "@/content/dogaclama";
import type { Level } from "@/content/types";
import { yolAdimSeviyesi } from "./seviye";
import { getYol } from "./yollar";

/** Kulak, ritim ve sap: Kulak Eğitimi, Ritim ve Klavye Görselleştirme yollarının ana bölüm adımları (yol sırasıyla, seviyeleriyle) */
export type BugunYolu = { slug: string; ad: string; adimlar: { kod: string; ad: string; bolum: string; seviye: Level | null }[] };
/** Doğaçlama eşliği (günün eşliği tarihe göre seçilir) */
export type BugunEsligi = { slug: string; ad: string; ton: string; tur: string; bpm: number };

export async function getBugunYollari(): Promise<BugunYolu[]> {
  const yollar = await Promise.all([getYol("kulak"), getYol("ritim"), getYol("klavye")]);
  return yollar
    .filter((y): y is NonNullable<typeof y> => !!y)
    .map((y) => {
      const ana = new Map(y.bolumler.filter((b) => !b.ek).map((b) => [b.no, b.ad]));
      return {
        slug: y.slug,
        ad: y.ad,
        adimlar: y.adimlar.filter((a) => ana.has(a.bolum)).map((a) => ({ kod: a.kod, ad: a.ad, bolum: ana.get(a.bolum)!, seviye: yolAdimSeviyesi(y, a) ?? null })),
      };
    });
}

export function bugunEslikleri(): BugunEsligi[] {
  return BACKINGS.map((b) => ({ slug: b.slug, ad: b.title, ton: b.key, tur: b.style, bpm: b.bpm }));
}

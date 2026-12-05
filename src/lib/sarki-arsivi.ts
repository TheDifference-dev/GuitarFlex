// Şarkı Arşivi yardımcıları: aranan ya da Excel'den gelen bir şarkının defterdeki kimliği. Aynı şarkı (ad ve sanatçı,
// büyük/küçük harf duyarsız) defterde ya da Şarkı Kütüphanesi'nde varsa onun kaydı kullanılır; yoksa Songsterr'de
// açılan yeni bir şarkı kaydı olur. Böylece Excel'deki "Sultans of swing" ile "sultans of swing" tek satırdır.

import { songsterrAdresi } from "./songsterr";
import { harfAnahtari, songsterrKaydi, type AlinanSarki, type DefterVeri, type KayitBilgisi } from "./defter";
import type { ExcelBlogu } from "./excel-tablo";

/** Şarkı önerisi (Şarkı Kütüphanesi'ndeki popüler şarkılar): arama ve ad tamamlama */
export type SarkiOnerisi = { title: string; artist: string; url: string };

export const kucukHarf = (s: string) => harfAnahtari(s).replace(/\s+/g, " ").trim();
const anahtar = (baslik: string, sanatci: string) => `${kucukHarf(baslik)}|${kucukHarf(sanatci)}`;

/** Şarkı bulucu: defterdeki şarkılar, öneriler ve bu oturumda yeni açılanlar arasında aynı şarkıyı arar */
export function sarkiBulucu(veri: DefterVeri, oneriler: SarkiOnerisi[]) {
  const bilinen = new Map<string, KayitBilgisi>();
  const adla = new Map<string, KayitBilgisi[]>();
  const koy = (b: KayitBilgisi, sanatci: string) => {
    const a = anahtar(b.baslik, sanatci);
    if (bilinen.has(a)) return;
    bilinen.set(a, b);
    const l = adla.get(kucukHarf(b.baslik)) ?? [];
    l.push(b);
    adla.set(kucukHarf(b.baslik), l);
  };
  for (const k of Object.values(veri.kayitlar)) if (k.tur === "sarki") koy({ id: k.id, tur: k.tur, baslik: k.baslik, altBaslik: k.altBaslik, href: k.href }, k.altBaslik);
  for (const o of oneriler) koy(songsterrKaydi(o.title, o.artist, o.url), o.artist);
  /** Şarkının kaydı; sanatçı boşsa adı tek bir şarkıya uyuyorsa o */
  return (baslik: string, sanatci: string): KayitBilgisi => {
    const b = bilinen.get(anahtar(baslik, sanatci));
    if (b) return b;
    const ayni = adla.get(kucukHarf(baslik));
    if (!sanatci.trim() && ayni?.length === 1) return ayni[0];
    const yeni = songsterrKaydi(baslik.trim(), sanatci.trim(), songsterrAdresi(`${sanatci} ${baslik}`.trim()));
    koy(yeni, sanatci);
    return yeni;
  };
}

/** Excel bloklarını arşive işlenecek şarkılara çevirir; sanatçısı yazılmamış satırlar en sona (adı eşleşebilsin) */
export function excelSarkilari(bloklar: ExcelBlogu[], veri: DefterVeri, oneriler: SarkiOnerisi[]): AlinanSarki[] {
  const bul = sarkiBulucu(veri, oneriler);
  const satirlar = bloklar.flatMap((b) => b.sarkilar.map((s) => ({ ...s, bolum: b.bolum })));
  const sirali = [...satirlar.filter((s) => s.sanatci), ...satirlar.filter((s) => !s.sanatci)];
  return sirali.map((s) => ({ bilgi: bul(s.baslik, s.sanatci), bolum: s.bolum, partlar: s.partlar }));
}

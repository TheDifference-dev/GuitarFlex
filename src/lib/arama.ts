// Genel arama (Ctrl/⌘+K): ortak tipler ve eşleştirme. Sunucuda dizin kurulur (arama-veri.ts), istemcide süzülür.

export type AramaTuru = "Sayfa" | "Bölüm" | "Kurs" | "Ders" | "Teori" | "Pratik" | "Adım" | "Şarkı" | "Eşlik" | "Parça";

/** t: ad, a: bağlam (kurs, bölüm, sanatçı), h: adres, k: tür, s: Songsterr bağlantısı (uygulama içi pencerede açılır) */
export type AramaOgesi = { t: string; a?: string; h: string; k: AramaTuru; s?: 1 };

/** Sonuçlarda tür sırası: önce sayfalar ve kurslar, en son tek tek şarkılar */
export const TUR_SIRASI: AramaTuru[] = ["Sayfa", "Bölüm", "Kurs", "Pratik", "Teori", "Ders", "Adım", "Eşlik", "Parça", "Şarkı"];

const HARF: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** Türkçe harf duyarsız sadeleştirme: "Isınma" = "isinma" = "ISINMA"; boşluklar teke iner */
export function sadelestir(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (c) => HARF[c])
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}#]+/gu, " ")
    .trim();
}

export type Hazir = AramaOgesi & { st: string; sa: string };
export const hazirla = (l: AramaOgesi[]): Hazir[] => l.map((o) => ({ ...o, st: sadelestir(o.t), sa: sadelestir(o.a ?? "") }));

/**
 * Sorguya uyan öğeler, en iyi eşleşme önde. Her kelime adda ya da bağlamda geçmeli; puan: ad sorguyla başlar (0),
 * adın bir kelimesi sorguyla başlar (1), ad sorguyu içerir (2), yalnız bağlamda geçer (3). Eşitlikte tür sırası ve kısa ad.
 */
export function ara(dizin: Hazir[], q: string, sinir = 40): Hazir[] {
  const s = sadelestir(q);
  if (!s) return [];
  const kelimeler = s.split(" ");
  const puanli: { o: Hazir; p: number }[] = [];
  for (const o of dizin) {
    const tum = `${o.st} ${o.sa}`;
    if (!kelimeler.every((k) => tum.includes(k))) continue;
    const p = o.st.startsWith(s) ? 0 : ` ${o.st}`.includes(` ${s}`) ? 1 : o.st.includes(s) ? 2 : kelimeler.every((k) => o.st.includes(k)) ? 2.5 : 3;
    puanli.push({ o, p });
  }
  puanli.sort((x, y) => x.p - y.p || TUR_SIRASI.indexOf(x.o.k) - TUR_SIRASI.indexOf(y.o.k) || x.o.t.length - y.o.t.length);
  return puanli.slice(0, sinir).map((x) => x.o);
}

/** Tek harfi sadeleştir (uzunluk korunur): vurgulamada sorgunun adın neresinde geçtiğini bulmak için */
const harf = (c: string) => {
  const l = c.toLocaleLowerCase("tr");
  const m = HARF[l] ?? l.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return m.length === 1 ? m : c;
};

/** Sorgunun (ya da ilk kelimesinin) metinde geçtiği aralık; yoksa null */
export function eslesmeAraligi(metin: string, q: string): [number, number] | null {
  const s = sadelestir(q);
  if (!s) return null;
  const n = metin.split("").map(harf).join("");
  for (const aday of [s, s.split(" ")[0]]) {
    const i = n.indexOf(aday);
    if (i >= 0) return [i, i + aday.length];
  }
  return null;
}

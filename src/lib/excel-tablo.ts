// Excel'den şarkı arşivi alma (05.12.2026, Arda: "böyle bir excelim var, bildiğim şarkıları, öğrendiğim şarkıları ve
// öğrenmek için kaydettiğim bir arşivim var … hangi partını biliyorum hangi partını çalışıyorum renk kodlarıyla").
// İki kaynak aynı ızgaraya (satır × sütun, hücre: metin + dolgu rengi) çevrilir:
//   • .xlsx dosyası: zip tarayıcının kendi açıcısıyla (DecompressionStream) açılır, ilk sayfa ve hücre dolguları okunur
//     (kütüphane yok, dosya bu bilgisayardan çıkmaz)
//   • yapıştırma: Excel'de seçip kopyalanan hücreler (HTML'de renkler de gelir; düz metinde yalnız sekmeli satırlar)
// Izgaradan şarkılar: başlık satırındaki her "ŞARKI" sütunu bir blok başlatır (yanında GRUP ve PART), bloğun üstündeki
// ad (BİLİNEN / ÖĞRENİLEN / ARŞİV) bölümü seçer. Renk → part durumu: yeşil biliyorum, turuncu çalışıyorum, sarı sırada,
// kırmızı zor.

import { TAMAMI, bolumunPartDurumu, partlariAyir, type ArsivBolumu, type Part, type PartDurum } from "./defter-cekirdek";

/** Hücre: metin ve dolgu rengi ("RRGGBB", yoksa null) */
export type Hucre = { metin: string; renk: string | null };
export type Izgara = Hucre[][];

const SINIR_SATIR = 5000;
const SINIR_SUTUN = 200;

/* ───────────── Renk ───────────── */

/** Dolgu renginden part durumu: tonuna göre yeşil / turuncu / sarı / kırmızı; beyaz, gri ve diğer renkler null */
export function renktenDurum(renk: string | null): PartDurum | null {
  const m = renk?.match(/^#?(?:[0-9a-f]{2})?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const en = Math.max(r, g, b);
  const az = Math.min(r, g, b);
  const l = (en + az) / 2;
  const fark = en - az;
  if (fark < 0.15 || l > 0.96 || l < 0.08) return null;
  let h = en === r ? ((g - b) / fark) % 6 : en === g ? (b - r) / fark + 2 : (r - g) / fark + 4;
  h = (h * 60 + 360) % 360;
  if (h < 18 || h >= 330) return "zor";
  if (h < 50) return "calisiyorum";
  if (h < 70) return "sirada";
  if (h < 175) return "biliyorum";
  return null;
}

/* ───────────── Izgaradan şarkılar ───────────── */

/** Excel'den çıkan şarkı satırı (kayıt bilgisi henüz yok) */
export type ExcelSarkisi = { baslik: string; sanatci: string; partlar: Part[] };
/** Excel bloğu: üstündeki ad (BİLİNEN …), seçilen bölüm ve şarkıları */
export type ExcelBlogu = { ad: string | null; bolum: ArsivBolumu; sarkilar: ExcelSarkisi[] };

const kucuk = (s: string) => s.toLocaleLowerCase("tr").trim();
const SARKI_BASLIK = /^(şarkı|sarki|şarkı adı|sarki adi|şarkılar|song|songs|title|parça|parca)$/;
const GRUP_BASLIK = /^(grup|grub|sanatçı|sanatci|artist|band|gruplar)$/;
const PART_BASLIK = /^(part|partlar|kısım|kisim|kısımlar|bölüm|bolum)$/;

/** Blok adından bölüm: BİLİNEN / Bildiğim → Öğrendim, ÖĞRENİLEN / Çalıştığım → Öğreniyorum, ARŞİV / Liste → Arşiv */
export function adinBolumu(ad: string | null): ArsivBolumu | null {
  const a = kucuk(ad ?? "");
  if (!a) return null;
  if (/arşiv|arsiv|archive|liste|istek/.test(a)) return "arsiv";
  if (/bil|known|öğrendi|ogrendi/.test(a)) return "ogrendim";
  if (/öğren|ogren|çalış|calis|learning/.test(a)) return "devam";
  return null;
}

/**
 * Izgarayı bloklara ayırır. Başlık satırı ("ŞARKI" hücresi olan ilk satır) yoksa her satır şarkı, grup, part sırasıyla
 * okunur (tek blok, `varsayilan` bölüm). Boş bloklar atılır.
 */
export function izgaradanBloklar(iz: Izgara, varsayilan: ArsivBolumu): ExcelBlogu[] {
  const h = iz.findIndex((satir) => satir.some((c) => SARKI_BASLIK.test(kucuk(c.metin))));
  type Sutun = { sarki: number; grup: number | null; part: number | null; ad: string | null };
  let sutunlar: Sutun[];
  let ilk: number;
  if (h < 0) {
    // Başlıksız yapıştırma: ilk dolu sütundan başlayarak şarkı, grup, part
    const bas = Math.min(...iz.map((s) => s.findIndex((c) => c.metin.trim())).filter((i) => i >= 0));
    if (!Number.isFinite(bas)) return [];
    sutunlar = [{ sarki: bas, grup: bas + 1, part: bas + 2, ad: null }];
    ilk = 0;
  } else {
    const baslik = iz[h];
    sutunlar = [];
    baslik.forEach((c, i) => {
      if (!SARKI_BASLIK.test(kucuk(c.metin))) return;
      const sonraki = baslik.findIndex((x, j) => j > i && SARKI_BASLIK.test(kucuk(x.metin)));
      const sinir = sonraki < 0 ? baslik.length : sonraki;
      const bul = (r: RegExp) => {
        for (let j = i + 1; j < sinir; j++) if (r.test(kucuk(baslik[j]?.metin ?? ""))) return j;
        return null;
      };
      // Blok adı: başlığın üstündeki iki satırda, sütunun ya da bir solunun hücresi
      let ad: string | null = null;
      for (let r = h - 1; r >= Math.max(0, h - 2) && !ad; r--) for (const j of [i, i - 1, i + 1]) if (!ad && iz[r]?.[j]?.metin.trim()) ad = iz[r][j].metin.trim();
      sutunlar.push({ sarki: i, grup: bul(GRUP_BASLIK) ?? (i + 1 < sinir ? i + 1 : null), part: bul(PART_BASLIK), ad });
    });
    ilk = h + 1;
  }
  const bloklar: ExcelBlogu[] = sutunlar.map((s) => ({ ad: s.ad, bolum: adinBolumu(s.ad) ?? varsayilan, sarkilar: [] }));
  for (let r = ilk; r < iz.length; r++) {
    sutunlar.forEach((s, n) => {
      const hucre = iz[r]?.[s.sarki];
      const baslik = hucre?.metin.trim().replace(/\s+/g, " ") ?? "";
      if (!baslik || SARKI_BASLIK.test(kucuk(baslik))) return;
      const sanatci = (s.grup !== null ? iz[r]?.[s.grup]?.metin : "")?.trim().replace(/\s+/g, " ") ?? "";
      const partHucre = s.part !== null ? iz[r]?.[s.part] : undefined;
      const satirRengi = renktenDurum(hucre?.renk ?? null);
      const renk = renktenDurum(partHucre?.renk ?? null) ?? satirRengi;
      const adlar = partlariAyir(partHucre?.metin ?? "");
      const partlar: Part[] = adlar.map((ad) => ({ ad, durum: renk ?? bolumunPartDurumu(bloklar[n].bolum) }));
      // Part yazılmamış ama satır boyanmışsa renk şarkının tamamına
      if (!partlar.length && satirRengi) partlar.push({ ad: TAMAMI, durum: satirRengi });
      bloklar[n].sarkilar.push({ baslik: baslik.slice(0, 120), sanatci: sanatci.slice(0, 120), partlar });
    });
  }
  return bloklar.filter((b) => b.sarkilar.length);
}

/* ───────────── Yapıştırma ───────────── */

const cssRengi = (css: string) => {
  const m = css.match(/background(?:-color)?\s*:\s*([^;"]+)/i);
  return m ? renkMetni(m[1]) : null;
};
/** "#00B050", "rgb(0, 176, 80)", "#0b5" → "00B050" */
function renkMetni(x: string): string | null {
  const t = x.trim();
  const hex = t.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (hex) return (hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1]).toUpperCase();
  const rgb = t.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (rgb) return rgb.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("").toUpperCase();
  return null;
}

/** Excel'den yapıştırılan içerik: HTML tablosu varsa renkleriyle, yoksa sekmeli düz metin. Tarayıcıda çalışır. */
export function yapistirmaOku(html: string, metin: string): Izgara {
  if (html && /<table/i.test(html) && typeof DOMParser !== "undefined") {
    const belge = new DOMParser().parseFromString(html, "text/html");
    // Excel sınıflara renk yazar: <style> .xl65 {background:#00B050;} … <td class=xl65>
    const siniflar = new Map<string, string>();
    for (const st of belge.querySelectorAll("style")) {
      for (const m of (st.textContent ?? "").matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)) {
        const r = cssRengi(m[2]);
        if (r) siniflar.set(m[1], r);
      }
    }
    const iz: Izgara = [];
    for (const tr of [...belge.querySelectorAll("tr")].slice(0, SINIR_SATIR)) {
      const satir: Hucre[] = [];
      for (const td of tr.querySelectorAll("td, th")) {
        const renk = cssRengi(td.getAttribute("style") ?? "") ?? (td.getAttribute("bgcolor") ? renkMetni(td.getAttribute("bgcolor")!) : null) ?? [...td.classList].map((c) => siniflar.get(c)).find(Boolean) ?? null;
        const hucre = { metin: (td.textContent ?? "").replace(/\s+/g, " ").trim(), renk };
        const yayilim = Math.min(SINIR_SUTUN, Math.max(1, Number(td.getAttribute("colspan")) || 1));
        satir.push(hucre, ...Array.from({ length: yayilim - 1 }, () => ({ metin: "", renk: null })));
      }
      iz.push(satir.slice(0, SINIR_SUTUN));
    }
    if (iz.some((s) => s.some((c) => c.metin))) return iz;
  }
  return metin
    .replace(/\r/g, "")
    .split("\n")
    .slice(0, SINIR_SATIR)
    .map((s) => s.split("\t").slice(0, SINIR_SUTUN).map((m) => ({ metin: m.trim(), renk: null })));
}

/* ───────────── .xlsx ───────────── */

const varlik = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()],
  );
const ozellik = (etiket: string, ad: string) => etiket.match(new RegExp(`\\b${ad}="([^"]*)"`))?.[1] ?? null;
/** <t> parçalarının metni (zengin metin: <r><t>…</t></r>; okunuş ipuçları <rPh> atılır) */
const metinParcalari = (xml: string) => varlik([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

async function zipAc(veri: ArrayBuffer, istenen: (ad: string) => boolean): Promise<Map<string, string>> {
  const d = new DataView(veri);
  const u8 = new Uint8Array(veri);
  let son = -1;
  for (let i = veri.byteLength - 22; i >= Math.max(0, veri.byteLength - 65557); i--) {
    if (d.getUint32(i, true) === 0x06054b50) {
      son = i;
      break;
    }
  }
  if (son < 0) throw new Error("Bu dosya bir Excel (.xlsx) dosyası değil.");
  const adet = d.getUint16(son + 10, true);
  let p = d.getUint32(son + 16, true);
  const cozucu = new TextDecoder();
  const dosyalar = new Map<string, string>();
  for (let n = 0; n < adet && p + 46 <= veri.byteLength; n++) {
    if (d.getUint32(p, true) !== 0x02014b50) break;
    const yontem = d.getUint16(p + 10, true);
    const boyut = d.getUint32(p + 20, true);
    const adUz = d.getUint16(p + 28, true);
    const ekUz = d.getUint16(p + 30, true);
    const notUz = d.getUint16(p + 32, true);
    const yerel = d.getUint32(p + 42, true);
    const ad = cozucu.decode(u8.subarray(p + 46, p + 46 + adUz));
    p += 46 + adUz + ekUz + notUz;
    if (!istenen(ad) || d.getUint32(yerel, true) !== 0x04034b50) continue;
    const bas = yerel + 30 + d.getUint16(yerel + 26, true) + d.getUint16(yerel + 28, true);
    const sikisik = u8.slice(bas, bas + boyut);
    if (yontem === 0) dosyalar.set(ad, cozucu.decode(sikisik));
    else if (yontem === 8) {
      const akis = new Blob([sikisik]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      dosyalar.set(ad, await new Response(akis).text());
    }
  }
  return dosyalar;
}

const sutunNo = (ref: string) => {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "").toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
};

/** .xlsx dosyasının ilk sayfası: hücre metinleri ve dolgu renkleri */
export async function xlsxOku(veri: ArrayBuffer): Promise<Izgara> {
  const dosyalar = await zipAc(veri, (ad) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(ad));
  // İlk sayfanın dosyası: workbook.xml › ilk <sheet r:id> → rels › Target
  const kimlik = ozellik(dosyalar.get("xl/workbook.xml")?.match(/<sheet\b[^>]*>/)?.[0] ?? "", "r:id");
  const hedef = kimlik ? [...(dosyalar.get("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((r) => ozellik(r, "Id") === kimlik) : null;
  const hedefYol = hedef ? ozellik(hedef, "Target") : null;
  const sayfaYolu = hedefYol ? (hedefYol.startsWith("/") ? hedefYol.slice(1) : `xl/${hedefYol}`) : "xl/worksheets/sheet1.xml";
  const sayfa = dosyalar.get(sayfaYolu) ?? [...dosyalar.entries()].find(([ad]) => ad.startsWith("xl/worksheets/"))?.[1];
  if (!sayfa) throw new Error("Excel dosyasında sayfa bulunamadı.");

  const ortak = [...(dosyalar.get("xl/sharedStrings.xml") ?? "").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => metinParcalari(m[1]));
  // Biçimler: cellXfs › xf fillId → fills › patternFill fgColor rgb (tema renkleri okunmaz)
  const stiller = dosyalar.get("xl/styles.xml") ?? "";
  const dolgular = [...(stiller.match(/<fills\b[\s\S]*?<\/fills>/)?.[0] ?? "").matchAll(/<fill\b[^>]*?(?:\/>|>([\s\S]*?)<\/fill>)/g)].map((m) => {
    const desen = m[1]?.match(/<patternFill\b[^>]*>/)?.[0] ?? "";
    if (!desen || ozellik(desen, "patternType") === "none") return null;
    const rgb = m[1]?.match(/<fgColor\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/)?.[1];
    return rgb ? rgb.slice(-6).toUpperCase() : null;
  });
  const bicimler = [...(stiller.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/)?.[0] ?? "").matchAll(/<xf\b[^>]*>/g)].map((m) => {
    const f = ozellik(m[0], "fillId");
    return f !== null ? (dolgular[Number(f)] ?? null) : null;
  });

  const iz: Izgara = [];
  for (const c of sayfa.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = ozellik(c[1], "r");
    if (!ref) continue;
    const satir = Number(ref.match(/\d+$/)?.[0]) - 1;
    const sutun = sutunNo(ref);
    if (!(satir >= 0 && satir < SINIR_SATIR && sutun >= 0 && sutun < SINIR_SUTUN)) continue;
    const tur = ozellik(c[1], "t");
    const ic = c[2] ?? "";
    const v = ic.match(/<v>([\s\S]*?)<\/v>/)?.[1];
    const metin = tur === "s" ? (ortak[Number(v)] ?? "") : tur === "inlineStr" ? metinParcalari(ic) : v !== undefined ? varlik(v) : "";
    const s = ozellik(c[1], "s");
    const renk = s !== null ? (bicimler[Number(s)] ?? null) : null;
    while (iz.length <= satir) iz.push([]);
    const r = iz[satir];
    while (r.length <= sutun) r.push({ metin: "", renk: null });
    r[sutun] = { metin: metin.trim(), renk };
  }
  return iz;
}

/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { SITE } from "@/config/site";
import { Bant, SayfaBasi } from "@/components/site/Vitrin";
import UygulamaSimgesi, { type SimgeBoyutu } from "@/components/site/UygulamaSimgesi";
import { OZGUN_GLIF_ADI, OZGUN_GLIFLER, type OzgunGlif } from "@/components/site/glifler/Glifler";
import { KURS_SIMGELERI, RENK_ADI, SIMGE_DOKUMU, SIMGE_RENKLERI, kursSimgesi, type SimgeRengi } from "@/lib/simge";

export const metadata: Metadata = { title: "Marka" };

/** Renk paleti: Van Gogh "Gece" konsepti (globals.css değişkenleriyle aynı değerler) */
const PALETTE = [
  { group: "Sarı kağıt", colors: [{ c: "#F6ECC9", ad: "Zemin" }, { c: "#EFE1B5", ad: "Kart / bant" }, { c: "#ECDDAA", ad: "Üst çubuk" }] },
  { group: "Gece", colors: [{ c: "#081430", ad: "Gece" }, { c: "#10255A", ad: "Gece bandı" }, { c: "#1B2440", ad: "Metin" }] },
  { group: "Gökyüzü (etkileşim)", colors: [{ c: "#1D4FA8", ad: "Kobalt: bağlantı" }, { c: "#3A74C2", ad: "Gök" }, { c: "#8FB6E6", ad: "Bağlantı (gece)" }] },
  { group: "Işık", colors: [{ c: "#F2C230", ad: "Krom sarısı: ana düğme" }, { c: "#E8902A", ad: "Turuncu" }, { c: "#2F7A3A", ad: "Selvi yeşili: tamam" }] },
];

/** WCAG 2.1 kontrast oranları (AA: normal yazı ≥ 4,5, büyük yazı ve grafik ≥ 3); değerler hesaplandı */
const KONTRAST = [
  { on: "#FFFFFF", arka: "#1D4FA8", oran: "7,68", nerede: "Seçili sekme / çip yazısı" },
  { on: "#1D4FA8", arka: "#F6ECC9", oran: "6,49", nerede: "Bağlantı kağıt zeminde" },
  { on: "#1D4FA8", arka: "#EFE1B5", oran: "5,89", nerede: "Bağlantı kart / bant zemininde" },
  { on: "#1A1405", arka: "#F2C230", oran: "10,94", nerede: "Ana düğme (krom sarısı)" },
  { on: "#4A5370", arka: "#EFE1B5", oran: "5,83", nerede: "İkincil yazı kart zemininde" },
  { on: "#8FB6E6", arka: "#081430", oran: "8,67", nerede: "Bağlantı gece temasında" },
  { on: "#F3ECD6", arka: "#081430", oran: "15,42", nerede: "Yazı gece temasında" },
  { on: "#081430", arka: "#8FB6E6", oran: "8,67", nerede: "Gece temasında seçili çip yazısı" },
  { on: "#FFFFFF", arka: "#C8920F → #875A03", oran: "4,01 (orta)", nerede: "En açık simge rengi (sarı): glif geçişin ortasında ≥ 3,5" },
];

const ICON_SIZES = [
  { file: "simge", size: 160 },
  { file: "simge", size: 96 },
  { file: "simge-kucuk", size: 48 },
  { file: "simge-kucuk", size: 32 },
  { file: "simge-kucuk", size: 16 },
];

const USES = [
  { what: "Kaynak çizim", where: "scripts/kaynak/cizim-kaynak.png (karakalem) · eski sürümler /marka/cizim-acik.png, cizim-koyu.png" },
  { what: "Üst çubuk logosu", where: "/marka/logo.png (128 px; figüre kırpılmış Van Gogh simgesi)" },
  { what: "Uygulama simgesi", where: "/marka/simge.svg · simge-512.png · küçük boyutlar simge-kucuk.svg" },
  { what: "Sekme ve masaüstü", where: "src/app/icon.png · apple-icon.png · desktop/icon.png (512) · desktop/icon.ico (16–256)" },
  { what: "Kapak", where: "/marka/kapak-genis.jpg (ana sayfa ve açılış ekranı, yazısız 1920×900) · kapak.png / kapak.svg (1600×900) · kapak-kare.png (1080×1080)" },
  { what: "Üretici", where: "scripts/marka-vangogh.py + marka-vangogh-yazi.mjs (fırça motoru scripts/vangogh/; kaynak çizim yukarıda)" },
];

const BOYUTLAR: SimgeBoyutu[] = [152, 96, 60, 44, 32, 24];

/** Her rengi kullanan kurslar (marka sayfasındaki renk dökümü) */
const RENK_KURSLARI: Record<SimgeRengi, string[]> = Object.fromEntries(
  SIMGE_RENKLERI.map((r) => [r, Object.entries(KURS_SIMGELERI).filter(([, x]) => x.renk === r).map(([slug]) => slug)]),
) as Record<SimgeRengi, string[]>;

/** Glif kataloğunda her glif, onu kullanan ilk kursun renginde (yoksa grafit) */
const glifRengi = (g: OzgunGlif): SimgeRengi => Object.values(KURS_SIMGELERI).find((x) => x.glif === g)?.renk ?? (["ritim", "klavye", "kulak", "okuma", "armoni"].includes(g) ? "indigo" : "grafit");

const GLIFLER = Object.keys(OZGUN_GLIFLER) as OzgunGlif[];

export default function BrandPage() {
  return (
    <div>
      <SayfaBasi
        ton="koyu"
        kirinti={[{ label: "Marka" }]}
        baslik="Marka"
        alt="Arda Uğur'un karakalem gitarist çizimi, Van Gogh'un yıldızlı gece fırçasıyla yeniden boyandı: gece mavisi figür, sarı ay halesi, girdaplı gökyüzü. Uygulama kağıt zemin, gece mavisi yazı, kobalt bağlantı ve krom sarısı düğmelerle aynı paleti kullanır."
        ek={<img src="/marka/simge-512.png" alt={`${SITE.name} simgesi`} width={512} height={512} className="mx-auto mt-8 block size-[360px]" />}
        className="!pb-0"
      />

      <Bant ton="gri">
        <h2 className="baslik-orta mb-8 text-center">Logo ve uygulama simgesi</h2>
        <div className="mx-auto grid max-w-[1100px] gap-3 md:grid-cols-2">
          <div className="doseme items-stretch gap-6 p-8 text-left">
            <p className="text-xs font-semibold text-muted">Üst çubukta: küçük simge (figüre kırpılmış)</p>
            <div className="gnav flex h-12 items-center gap-1.5 rounded-xl border border-[var(--line)] px-4 text-[14px] font-semibold text-heading">
              <img src="/marka/logo.png" alt="" width={34} height={34} className="-my-2 size-[34px]" />
              {SITE.name}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <figure className="overflow-hidden rounded-xl bg-[var(--bg)]">
                <img src="/marka/cizim-acik.png" alt="Kaynak karakalem çizim" width={1024} height={1024} className="block h-auto w-full" />
                <figcaption className="px-3 py-2 text-xs text-muted">Kaynak: karakalem çizim</figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl">
                <img src="/marka/simge-512.png" alt="Van Gogh fırçasıyla yeniden boyanmış hâli" width={512} height={512} className="block h-auto w-full" />
                <figcaption className="px-3 py-2 text-xs text-muted">Van Gogh &quot;Gece&quot; fırçasıyla</figcaption>
              </figure>
            </div>
          </div>
          <div className="doseme items-stretch gap-6 p-8 text-left">
            <p className="text-xs font-semibold text-muted">Uygulama simgesi: 32 px ve altında figüre kırpılmış çizim</p>
            <div className="flex flex-wrap items-end justify-center gap-6">
              {ICON_SIZES.map((s) => (
                <figure key={`${s.file}-${s.size}`} className="flex flex-col items-center gap-2">
                  <img src={`/marka/${s.file}.svg`} alt={s.size === 160 ? `${SITE.name} simgesi` : ""} width={s.size} height={s.size} />
                  <figcaption className="font-mono text-xs text-muted">{s.size} px</figcaption>
                </figure>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <img src="/marka/kapak-kare.png" alt={`${SITE.name} kare kapak`} width={120} height={120} className="rounded-xl" />
              <p className="text-sm text-muted">Kare kapak · 1080×1080. Sosyal medya paylaşımları için; başlık Inter yazı tipiyle basıldı.</p>
            </div>
          </div>
        </div>
        <img src="/marka/kapak.png" alt={`${SITE.name} — Gitar akademisi kapağı`} width={1600} height={900} className="mx-auto mt-3 block h-auto w-full max-w-[1100px] rounded-[var(--radius-tile)]" />
        <ul className="mx-auto mt-8 max-w-[860px] space-y-1.5 text-sm">
          {USES.map((u) => (
            <li key={u.what}>
              <b className="font-semibold text-heading">{u.what}:</b> <span className="text-muted">{u.where}</span>
            </li>
          ))}
        </ul>
      </Bant>

      <Bant ton="beyaz" id="simgeler" className="scroll-mt-12">
        <h2 className="baslik-orta mb-3 text-center">Uygulama simgeleri</h2>
        <p className="mx-auto mb-10 max-w-[760px] text-center text-muted">
          Uygulamadaki tek simge türü (iPhone simgesi gibi): yuvarlatılmış kare, üstten alta hafifçe koyulaşan tek renk zemin, ortada beyaz, tek kalınlıkta
          çizgi glif. Her kursun kendi rengi vardır; glif, tekniğin kendisini gösteren sade bir müzik ya da tab işaretidir. {SIMGE_DOKUMU.reduce((n, g) => n + g.simgeler.length, 0)} eşleme.
        </p>
        <div className="mx-auto max-w-[1100px] space-y-12">
          <div className="flex flex-wrap items-end justify-center gap-8">
            {BOYUTLAR.map((b) => (
              <figure key={b} className="flex flex-col items-center gap-2">
                <UygulamaSimgesi simge={kursSimgesi("bend-vibrato")} boyut={b} />
                <figcaption className="font-mono text-xs text-muted">{b} px</figcaption>
              </figure>
            ))}
          </div>
          <ul className="mx-auto grid max-w-[1100px] grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7" aria-label="Simge renkleri">
            {SIMGE_RENKLERI.map((r) => (
              <li key={r} data-renk={r} className="card renkli-kart flex flex-col items-center gap-2 p-4 pt-5 text-center">
                <UygulamaSimgesi simge={{ glif: "nota", renk: r }} boyut={60} />
                <span className="text-[15px] font-semibold">{RENK_ADI[r]}</span>
                <span className="text-xs text-muted">{RENK_KURSLARI[r].length ? RENK_KURSLARI[r].join(", ") : "araçlar, ödüller"}</span>
              </li>
            ))}
          </ul>

          <section aria-labelledby="glifler">
            <h3 id="glifler" className="mb-1 text-[21px] font-semibold">
              Özgün glifler <span className="text-sm font-medium text-muted">{GLIFLER.length}</span>
            </h3>
            <p className="mb-5 text-sm text-muted">24×24 ızgara, 1,75 çizgi, yuvarlak uçlar. Her biri 152 ve 32 px&apos;de.</p>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-x-3 gap-y-6">
              {GLIFLER.map((g) => (
                <li key={g} className="flex flex-col items-center gap-2 text-center text-xs">
                  <UygulamaSimgesi simge={{ glif: g, renk: glifRengi(g) }} boyut={152} />
                  <span className="flex items-center gap-2">
                    <UygulamaSimgesi simge={{ glif: g, renk: glifRengi(g) }} boyut={32} />
                    {OZGUN_GLIF_ADI[g]}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {SIMGE_DOKUMU.map((g) => (
            <section key={g.baslik}>
              <h3 className="mb-4 text-[21px] font-semibold">
                {g.baslik} <span className="text-sm font-medium text-muted">{g.simgeler.length}</span>
              </h3>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-2 gap-y-5">
                {g.simgeler.map((x) => (
                  <li key={x.ad} className="flex flex-col items-center gap-1.5 text-center text-xs leading-tight">
                    <UygulamaSimgesi simge={x.simge} boyut={60} />
                    <span className="break-words">{x.ad}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Bant>

      <Bant ton="gri">
        <h2 className="baslik-orta mb-8 text-center">Renk paleti</h2>
        <div className="mx-auto grid max-w-[1100px] gap-10 md:grid-cols-2 lg:grid-cols-4">
          {PALETTE.map((p) => (
            <div key={p.group}>
              <h3 className="mb-3 text-center text-[21px] font-semibold">{p.group}</h3>
              <div className="flex flex-wrap justify-center gap-3">
                {p.colors.map(({ c, ad }) => (
                  <div key={c} className="w-28 overflow-hidden rounded-xl border border-line">
                    <div className="h-14" style={{ background: c }} />
                    <p className="bg-panel px-2 pt-1 text-xs font-semibold">{ad}</p>
                    <p className="bg-panel px-2 pb-1 font-mono text-xs text-muted">{c}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-10 flex max-w-[1100px] flex-wrap items-center justify-center gap-4">
          <span className="btn-primary px-[15px] py-2 text-[14px]">Birincil düğme</span>
          <span className="btn-secondary px-[15px] py-2 text-[14px]">İkincil düğme</span>
          <span className="metin-bag">
            Metin bağlantı <span aria-hidden>›</span>
          </span>
          <span className="bant-koyu inline-flex items-center gap-4 rounded-full px-5 py-2">
            <span className="btn-primary px-[15px] py-2 text-[14px]">Koyu bantta</span>
            <span className="metin-bag">
              Bağlantı <span aria-hidden>›</span>
            </span>
          </span>
        </div>
        <h3 className="mt-12 mb-3 text-center text-[21px] font-semibold">Kontrast (WCAG 2.1 AA)</h3>
        <table className="mx-auto w-full max-w-[860px] text-left text-sm">
          <thead className="text-xs text-muted">
            <tr>
              <th className="px-3 py-2 font-semibold">Örnek</th>
              <th className="px-3 py-2 font-semibold">Oran</th>
              <th className="px-3 py-2 font-semibold">Nerede</th>
            </tr>
          </thead>
          <tbody>
            {KONTRAST.map((k) => (
              <tr key={k.on + k.arka} className="border-t border-line">
                <td className="px-3 py-2">
                  <span className="inline-block rounded-md px-2 py-0.5 font-mono text-xs" style={{ color: k.on, background: k.arka }}>
                    {k.on} / {k.arka}
                  </span>
                </td>
                <td className="px-3 py-2 font-mono tabular-nums">{k.oran}:1</td>
                <td className="px-3 py-2 text-muted">{k.nerede}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Bant>
    </div>
  );
}

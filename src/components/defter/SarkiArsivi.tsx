"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { ExternalLink, FileSpreadsheet, GripVertical, Search, X } from "lucide-react";
import Link from "next/link";
import SarkiKapagi from "@/components/SarkiKapagi";
import SongsterrBag from "@/components/SongsterrBag";
import {
  ARSIV_BOLUMLERI, ARSIV_BOLUMU_ADI, arsivBolumu, arsivdenCikar, arsiveTasi, bolumunPartDurumu, defterIsle, disKayit, kayitAc, listeTasi, partAyarla, partlariAyir, useDefter,
  type ArsivBolumu, type Kayit, type KayitBilgisi,
} from "@/lib/defter";
import { kucukHarf, sarkiBulucu, type SarkiOnerisi } from "@/lib/sarki-arsivi";
import ExcelAl from "./ExcelAl";
import { BOLUM, Lejant, PartCipi, PartOnerileri } from "./ArsivParcalari";

const TUR = "application/x-gf-sarki";
type Tasinan = { bilgi: KayitBilgisi; kaynak: ArsivBolumu | null };
const bilgiOf = (k: Kayit): KayitBilgisi => ({ id: k.id, tur: k.tur, baslik: k.baslik, altBaslik: k.altBaslik, href: k.href });

/**
 * Şarkı Arşivi (05.12.2026, Arda'nın Excel'i gibi): Öğreniyorum / Öğrendim / Arşiv tabloları, her şarkının karşısında
 * renkli partları. Üstte ara: Şarkı Kütüphanesi'nden ya da yeni bir şarkı kartını bölüme sürükle (ya da düğmesine bas);
 * satırlar da bölümler arasında sürüklenir. Arşiv, Çalışma listem'in kendisidir (sırası sürüklenerek değişir).
 * Veri Çalışma Defteri'nde (gf-defter): Profil › Şarkılarım ve şarkı kartlarındaki düğmeler aynı kayıtları gösterir.
 */
export default function SarkiArsivi({ oneriler }: { oneriler: SarkiOnerisi[] }) {
  const veri = useDefter();
  const [q, setQ] = useState("");
  const [grup, setGrup] = useState("");
  const [durumMetni, setDurumMetni] = useState("");
  const [uzerinde, setUzerinde] = useState<ArsivBolumu | null>(null);
  const [excel, setExcel] = useState(false);
  const tasinan = useRef<Tasinan | null>(null);

  const satirlar = useMemo(() => {
    const s = Object.values(veri.kayitlar).filter((k) => k.tur === "sarki");
    const bolumde = (b: ArsivBolumu) => s.filter((k) => arsivBolumu(veri, k) === b);
    return {
      devam: bolumde("devam").sort((a, b) => b.guncellendi.localeCompare(a.guncellendi)),
      ogrendim: bolumde("ogrendim").sort((a, b) => a.baslik.localeCompare(b.baslik, "tr")),
      arsiv: veri.liste.map((id) => veri.kayitlar[id]).filter((k): k is Kayit => !!k && k.tur === "sarki" && k.durum === null),
    } satisfies Record<ArsivBolumu, Kayit[]>;
  }, [veri]);

  // Arama: tablolardaki satırları süzer, üstte eklenecek şarkıları (Şarkı Kütüphanesi ve yeni şarkı) gösterir
  const aranan = kucukHarf(q);
  const arananGrup = kucukHarf(grup);
  const uyar = (k: Kayit) =>
    (!aranan || kucukHarf(`${k.baslik} ${k.altBaslik} ${k.partlar.map((p) => p.ad).join(" ")}`).includes(aranan)) && (!arananGrup || kucukHarf(k.altBaslik).includes(arananGrup));
  const sonuclar = ((): { bilgi: KayitBilgisi; kaynak: string }[] => {
    if (!aranan && !arananGrup) return [];
    const bul = sarkiBulucu(veri, oneriler);
    const arsivde = (b: KayitBilgisi) => {
      const k = veri.kayitlar[b.id];
      return !!k && arsivBolumu(veri, k) !== null;
    };
    const l: { bilgi: KayitBilgisi; kaynak: string }[] = oneriler
      .filter((o) => (!aranan || kucukHarf(`${o.title} ${o.artist}`).includes(aranan)) && (!arananGrup || kucukHarf(o.artist).includes(arananGrup)))
      .map((o) => ({ bilgi: bul(o.title, o.artist), kaynak: "Şarkı Kütüphanesi" }))
      .filter((x) => !arsivde(x.bilgi))
      .slice(0, 6);
    if (q.trim()) {
      const yeni = bul(q.trim(), grup.trim());
      if (!arsivde(yeni) && !l.some((x) => x.bilgi.id === yeni.id)) l.push({ bilgi: yeni, kaynak: veri.kayitlar[yeni.id] ? "Defterinde" : "Yeni şarkı · Songsterr'de açılır" });
    }
    return l;
  })();

  const tasi = (b: KayitBilgisi, hedef: ArsivBolumu, sira?: number) => {
    defterIsle((v) => {
      let x = arsiveTasi(v, b, hedef);
      if (hedef === "arsiv" && sira !== undefined) x = listeTasi(x, b.id, sira);
      return x;
    });
    setDurumMetni(`Taşındı: ${b.baslik} → ${ARSIV_BOLUMU_ADI[hedef]}`);
  };

  const surukleBasla = (e: DragEvent, t: Tasinan, gorsel?: Element | null) => {
    tasinan.current = t;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(TUR, t.bilgi.id);
    e.dataTransfer.setData("text/plain", `${t.bilgi.baslik}${t.bilgi.altBaslik ? ` · ${t.bilgi.altBaslik}` : ""}`);
    if (gorsel) e.dataTransfer.setDragImage(gorsel, 24, 20);
  };
  const surukleBitti = () => {
    tasinan.current = null;
    setUzerinde(null);
  };
  /** Bölüme (ya da Arşiv'de bir satırın önüne) bırakılabilir alan */
  const birakma = (hedef: ArsivBolumu, sira?: () => number) => ({
    onDragOver: (e: DragEvent) => {
      if (!tasinan.current) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (uzerinde !== hedef) setUzerinde(hedef);
    },
    onDragLeave: (e: DragEvent) => {
      if (!(e.currentTarget as Element).contains(e.relatedTarget as Node | null)) setUzerinde((u) => (u === hedef ? null : u));
    },
    onDrop: (e: DragEvent) => {
      const t = tasinan.current;
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      tasi(t.bilgi, hedef, sira?.());
      surukleBitti();
    },
  });

  const toplam = satirlar.devam.length + satirlar.ogrendim.length + satirlar.arsiv.length;

  return (
    <section id="arsiv" aria-label="Şarkı arşivi" className="scroll-mt-[calc(var(--nav-h,52px)+16px)] space-y-5" data-sarki-arsivi>
      {/* Ara ve ekle */}
      <div className="card p-4 sm:p-5" data-arsiv-ara>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-11 min-w-64 flex-[2] items-center gap-2 rounded-full border border-ink/10 bg-[var(--bg)] px-4">
            <Search size={18} className="shrink-0 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Şarkı ara ya da yeni şarkı yaz" className="w-full bg-transparent text-[15px] outline-none" aria-label="Şarkı ara" data-arsiv-q />
            {q && (
              <button type="button" onClick={() => setQ("")} className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ink/[0.08]" aria-label="Aramayı temizle">
                <X size={14} />
              </button>
            )}
          </label>
          <input value={grup} onChange={(e) => setGrup(e.target.value)} placeholder="Grup / sanatçı" className="h-11 min-w-44 flex-1 rounded-full border border-ink/10 bg-[var(--bg)] px-4 text-[15px] placeholder:text-muted" aria-label="Grup ya da sanatçı" data-arsiv-grup />
          <button type="button" onClick={() => setExcel(true)} className="btn-secondary h-11 px-4 text-sm" data-excel-ac>
            <FileSpreadsheet size={16} aria-hidden /> Excel&apos;den al
          </button>
        </div>

        {sonuclar.length > 0 && (
          <>
            <p className="mt-4 text-sm text-muted">Kartı aşağıdaki bölümlerden birine sürükle ya da düğmesine bas.</p>
            <ul className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3" aria-label="Eklenecek şarkılar">
              {sonuclar.map(({ bilgi, kaynak }) => (
                <li
                  key={bilgi.id}
                  draggable
                  onDragStart={(e) => surukleBasla(e, { bilgi, kaynak: null }, e.currentTarget)}
                  onDragEnd={surukleBitti}
                  className="flex cursor-grab items-center gap-3 rounded-2xl border border-ink/[0.08] bg-[var(--bg)] p-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.05)] transition hover:border-ink/20 active:cursor-grabbing"
                  data-arsiv-sonuc={bilgi.id}
                >
                  <GripVertical size={16} className="shrink-0 text-muted" aria-hidden />
                  <SarkiKapagi sanatci={bilgi.altBaslik || bilgi.baslik} baslik={bilgi.baslik} boyut={44} koseYaricap={10} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{bilgi.baslik}</p>
                    <p className="truncate text-xs text-muted">
                      {bilgi.altBaslik || "Sanatçı yok"} · {kaynak}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {ARSIV_BOLUMLERI.map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => tasi(bilgi, b)}
                          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ink/10 px-2.5 text-xs font-semibold transition hover:bg-ink/[0.06]"
                          aria-label={`${bilgi.baslik}: ${ARSIV_BOLUMU_ADI[b]}'e ekle`}
                          data-ekle={b}
                        >
                          <span className="size-2.5 rounded-full" style={{ background: BOLUM[b].renk }} aria-hidden />
                          {ARSIV_BOLUMU_ADI[b]}
                        </button>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs text-muted" role="status" data-arsiv-durum>
          {durumMetni ? `${durumMetni}. ` : ""}
          {aranan || arananGrup ? "Aşağıdaki tablolar da aramaya göre süzülür." : "Ara: tablolar süzülür, Şarkı Kütüphanesi'nden ya da yeni yazdığın şarkıdan kart çıkar."}
        </p>
      </div>

      {/* Bırakma çubuğu: sayfa kayarken de görünür; bölüme atlar, üstüne bırakılan şarkı o bölüme geçer */}
      <div className="sticky top-[calc(var(--nav-h,52px)+8px)] z-[5] grid grid-cols-3 gap-2 rounded-2xl border border-ink/[0.08] bg-[var(--bg)]/90 p-1.5 shadow-[0_6px_20px_-12px_rgb(0_0_0/0.35)] backdrop-blur" data-arsiv-cubuk>
        {ARSIV_BOLUMLERI.map((b) => (
          <a
            key={b}
            href={`#arsiv-${b}`}
            {...birakma(b)}
            className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold transition sm:text-[15px] ${uzerinde === b ? "text-[#1d1d1f]" : "hover:bg-ink/[0.05]"}`}
            style={uzerinde === b ? { background: BOLUM[b].renk } : undefined}
            data-birak={b}
          >
            <span className="size-3 shrink-0 rounded-full" style={{ background: BOLUM[b].renk }} aria-hidden />
            <span className="truncate">{ARSIV_BOLUMU_ADI[b]}</span>
            <span className="tabular-nums text-muted">{satirlar[b].length}</span>
          </a>
        ))}
      </div>

      <Lejant />
      <PartOnerileri />

      {ARSIV_BOLUMLERI.map((b) => {
        const l = satirlar[b].filter(uyar);
        return (
          <section
            key={b}
            id={`arsiv-${b}`}
            aria-labelledby={`arsiv-${b}-baslik`}
            {...birakma(b)}
            className="card scroll-mt-[calc(var(--nav-h,52px)+80px)] overflow-hidden !p-0"
            style={uzerinde === b ? { outline: `3px solid ${BOLUM[b].renk}`, outlineOffset: -3 } : undefined}
            data-arsiv-bolum={b}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line/70 px-4 py-3 sm:px-5" style={{ boxShadow: `inset 5px 0 0 ${BOLUM[b].renk}` }}>
              <h3 id={`arsiv-${b}-baslik`} className="text-[19px] font-semibold">
                {ARSIV_BOLUMU_ADI[b]}{" "}
                <span className="text-sm font-normal tabular-nums text-muted">
                  {l.length !== satirlar[b].length ? `${l.length} / ${satirlar[b].length}` : satirlar[b].length}
                </span>
              </h3>
              <p className="text-sm text-muted">{BOLUM[b].alt}</p>
            </div>
            {l.length ? (
              <>
                <div className="hidden grid-cols-[20px_minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,2.2fr)_auto] gap-x-3 border-b border-line/60 px-4 pb-2 pt-2.5 text-xs font-semibold text-muted sm:px-5 md:grid" aria-hidden>
                  <span />
                  <span>Şarkı</span>
                  <span>Grup</span>
                  <span>Partlar</span>
                  <span className="w-[164px]">Bölüm</span>
                </div>
                <ul className="divide-y divide-line/60">
                  {l.map((k, i) => (
                    <SarkiSatiri
                      key={k.id}
                      kayit={k}
                      bolum={b}
                      surukleBasla={(e, satir) => surukleBasla(e, { bilgi: bilgiOf(k), kaynak: b }, satir)}
                      surukleBitti={surukleBitti}
                      birakma={b === "arsiv" && l.length === satirlar[b].length ? birakma(b, () => veri.liste.indexOf(satirlar.arsiv[i].id)) : undefined}
                      tasi={(h) => tasi(bilgiOf(k), h)}
                    />
                  ))}
                </ul>
              </>
            ) : (
              <p className="m-4 rounded-xl border border-dashed border-ink/15 p-5 text-center text-sm text-muted sm:m-5">{satirlar[b].length ? "Aramaya uyan şarkı yok." : BOLUM[b].bos}</p>
            )}
          </section>
        );
      })}

      {toplam === 0 && !q && (
        <p className="text-center text-sm text-muted">
          Excel&apos;de şarkı listen varsa <b className="text-text">Excel&apos;den al</b> ile hepsini renkleriyle getir.
        </p>
      )}

      {excel && <ExcelAl oneriler={oneriler} onKapat={() => setExcel(false)} onBitti={(m) => setDurumMetni(m)} />}
    </section>
  );
}

type Birakma = { onDragOver: (e: DragEvent) => void; onDragLeave: (e: DragEvent) => void; onDrop: (e: DragEvent) => void };

function SarkiSatiri({
  kayit: k,
  bolum,
  surukleBasla,
  surukleBitti,
  birakma,
  tasi,
}: {
  kayit: Kayit;
  bolum: ArsivBolumu;
  surukleBasla: (e: DragEvent, satir: Element | null) => void;
  surukleBitti: () => void;
  birakma?: Birakma;
  tasi: (hedef: ArsivBolumu) => void;
}) {
  const satir = useRef<HTMLLIElement>(null);
  return (
    <li
      ref={satir}
      {...birakma}
      className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 transition hover:bg-ink/[0.025] sm:px-5 md:grid-cols-[20px_minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,2.2fr)_auto]"
      data-arsiv-satir={k.id}
    >
      <span
        draggable
        onDragStart={(e) => surukleBasla(e, satir.current)}
        onDragEnd={surukleBitti}
        className="flex h-9 cursor-grab items-center justify-center text-muted hover:text-text active:cursor-grabbing"
        title="Sürükle: başka bölüme taşı"
        data-tutamac
      >
        <GripVertical size={16} aria-hidden />
      </span>
      <div className="flex min-w-0 items-center gap-3">
        <SarkiKapagi sanatci={k.altBaslik || k.baslik} baslik={k.baslik} boyut={44} koseYaricap={10} className="shrink-0" />
        <div className="min-w-0">
          <SarkiAdi kayit={k} />
          <p className="truncate text-xs text-muted md:hidden">{k.altBaslik}</p>
        </div>
      </div>
      <p className="hidden truncate text-sm text-muted md:block">{k.altBaslik || "—"}</p>
      <div className="col-span-full max-md:order-last md:col-span-1">
        <Partlar kayit={k} bolum={bolum} />
      </div>
      <div className="flex items-center gap-1">
        <label className="relative">
          <span className="sr-only">{k.baslik}: bölüm</span>
          <select
            value={bolum}
            onChange={(e) => tasi(e.target.value as ArsivBolumu)}
            className="h-8 w-[128px] appearance-none rounded-full border border-ink/10 bg-ink/[0.04] pl-7 pr-3 text-xs font-semibold"
            data-tasi
          >
            {ARSIV_BOLUMLERI.map((b) => (
              <option key={b} value={b}>
                {ARSIV_BOLUMU_ADI[b]}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute left-2.5 top-1/2 size-2.5 -translate-y-1/2 rounded-full" style={{ background: BOLUM[bolum].renk }} aria-hidden />
        </label>
        <button
          type="button"
          onClick={() => defterIsle((v) => arsivdenCikar(v, bilgiOf(k)))}
          className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-ink/[0.08] hover:text-bad"
          aria-label={`${k.baslik}: arşivden çıkar`}
          title="Arşivden çıkar"
        >
          <X size={15} />
        </button>
      </div>
    </li>
  );
}

/** Şarkının bağlantısı: Songsterr şarkısı Songsterr penceresinde, kütüphane parçası uygulamada açılır */
function SarkiAdi({ kayit: k }: { kayit: Kayit }) {
  const sinif = "block truncate text-[15px] font-semibold hover:text-[var(--link)]";
  if (!k.href) return <span className={sinif}>{k.baslik}</span>;
  return disKayit(k.id) || k.href.startsWith("http") ? (
    <SongsterrBag q={k.href} onAc={() => defterIsle((v) => kayitAc(v, bilgiOf(k)))} className={`${sinif} !flex min-w-0 items-center gap-1`}>
      <span className="truncate">{k.baslik}</span> <ExternalLink size={12} className="shrink-0 text-muted" aria-hidden />
    </SongsterrBag>
  ) : (
    <Link href={k.href} className={sinif}>
      {k.baslik}
    </Link>
  );
}

/** Part çipleri: tıkla rengi değişir (yeşil → turuncu → sarı → kırmızı), × kaldırır; yanına yeni part yazılır */
function Partlar({ kayit: k, bolum }: { kayit: Kayit; bolum: ArsivBolumu }) {
  const [yeni, setYeni] = useState("");
  const ekle = () => {
    const adlar = partlariAyir(yeni);
    if (!adlar.length) return;
    defterIsle((v) => adlar.reduce((x, ad) => (x.kayitlar[k.id]?.partlar.some((p) => kucukHarf(p.ad) === kucukHarf(ad)) ? x : partAyarla(x, k.id, ad, bolumunPartDurumu(bolum))), v));
    setYeni("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`${k.baslik}: partlar`}>
      {k.partlar.map((p) => (
        <PartCipi key={p.ad} ad={p.ad} durum={p.durum} onDegis={(d) => defterIsle((v) => partAyarla(v, k.id, p.ad, d))} />
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ekle();
        }}
        className="flex items-center"
      >
        <input
          value={yeni}
          onChange={(e) => setYeni(e.target.value)}
          onBlur={ekle}
          list="arsiv-part-onerileri"
          maxLength={60}
          placeholder={k.partlar.length ? "+ part" : "+ part yaz (Intro, Solo…)"}
          aria-label={`${k.baslik}: part ekle`}
          className={`h-7 rounded-full border border-dashed border-ink/20 bg-transparent px-2.5 text-xs placeholder:text-muted focus:border-solid focus:bg-[var(--bg)] ${k.partlar.length ? "w-20 focus:w-36" : "w-44"} transition-[width]`}
          data-part-ekle
        />
      </form>
    </div>
  );
}

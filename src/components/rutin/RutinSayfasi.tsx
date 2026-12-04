"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, ChevronRight, Coffee, ExternalLink, ListChecks, Pause, Play, Plus, RotateCcw, Route, Search } from "lucide-react";
import SongsterrBag from "@/components/SongsterrBag";
import { songsterrAdresi, songsterrBaglantisi } from "@/lib/songsterr";
import TabPlayer, { type DevamKomutu, type TabSource } from "@/components/TabPlayer";
import { formatClock } from "@/components/CourseView";
import { ISINMA_GRUBU_ADI, RUTIN_KURSU, gununIsinmasi, teknik, type IsinmaGrubu, type RutinBlok, type TeknikId } from "@/content/rutin";
import { LEVELS } from "@/content/seviyeler";
import { lessonKey } from "@/content/courses";
import type { Level } from "@/content/types";
import { SEVIYE } from "@/content/seviyeler";
import { addPracticeTime, today, useProgress } from "@/lib/progress";
import { defterIsle, disKayit, durumAyarla, kayitAc, songsterrKaydi, sureEkle, useDefter, type Kayit, type KayitBilgisi } from "@/lib/defter";
import { gorevler, gunler, kurallar, type Gorev, type GorevKurali } from "@/lib/oyun";
import { teknikleriYaz } from "@/lib/gunun-teknikleri";
import { gununEsligi, siradakiAdim, useBugunPlani, type BugunPlani } from "@/lib/bugun-plani";
import type { BugunEsligi, BugunYolu } from "@/lib/bugun-veri";
import type { YolSirasi } from "@/lib/seviye";
import { seviyeIlerlemesi, yolDersiAdresi, yolumYaz } from "@/lib/yolum";
import { kursSimgesi } from "@/lib/simge";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import SeviyeSecici from "./SeviyeSecici";

export type RutinBlokVerisi = RutinBlok & { baslik: string; aciklama: string; tex: string; hedefDk: number; href: string; guitarProgram?: number };
/** Isınma kütüphanesinin bir ısınması (sunucudan: ders başlığı ve tab ile) */
export type IsinmaVerisi = Omit<RutinBlokVerisi, "dakika"> & { grup: IsinmaGrubu; teknikler: TeknikId[] };
/** Teknik adımının ders listesi: Teknik Egzersizler'deki tablı dersler, kurs sırasıyla */
export type TeknikDersi = { key: string; href: string; ad: string; kod: string; sinav: boolean };
export type RutinVerisi = {
  isinmalar: IsinmaVerisi[];
  /** Görünen kursu olan teknikler (seçim listesi) ve dersleri */
  teknikler: {
    id: TeknikId;
    ad: string;
    seviye: Level | null;
    href: string;
    dersler: TeknikDersi[];
  }[];
  /** İçerik paketindeki görev kuralları (yoksa varsayılanlar) */
  kural: GorevKurali | null;
  /** Kulak, ritim ve sap: Kulak Eğitimi, Ritim ve Klavye Görselleştirme yollarının ana adımları, sırayla (Seviye Yolu seviyesiyle) */
  yollar: BugunYolu[];
  /** Doğaçlama eşlikleri: günün eşliği tarihe göre seçilir */
  eslikler: BugunEsligi[];
  /** Seviye Yolu'nun ders sırası: Teknik adımı (Seviye Yolu modu) sıradaki dersleri buradan alır */
  yolSirasi: YolSirasi;
};

/** Kulak ve sap adımının günlük hedefi: iki yol adımı (gösterim; seri ve günlük görevler değişmez) */
const KULAK_HEDEF = 2;
/** Mola hatırlatıcısı: bugünkü toplam çalışma bu dakikayı geçince (her 25 dakikada) kısa mola önerilir */
const MOLA_DK = 25;

const VARSAYILAN_KURAL: GorevKurali = {
  egzersizDk: 35,
  kalkanGun: 7,
  kalkanMaks: 10,
  oyMaks: 10,
};
const KAYIT_ARALIGI = 5;
const hic = () => () => {};

/** Yerel bugün (sunucuda null): ısınma seçimi tarayıcının saatine göre */
function useBugun(): string | null {
  return useSyncExternalStore(hic, today, () => null);
}

export default function RutinSayfasi({ veri }: { veri: RutinVerisi }) {
  const bugun = useBugun();
  const p = useProgress();
  const defter = useDefter();
  const kural = veri.kural ?? VARSAYILAN_KURAL;
  const tarih = bugun ?? "2026-12-01";
  // Günün planı: Seviye Yolu modunda Teknik adımı yolun sıradaki dersleri (teknik seçmek gerekmez)
  const plan = useBugunPlani(veri.yolSirasi, bugun);
  const teknikler = plan.teknikler;
  const gv = gorevler(gunler(p, defter).get(tarih), kural, teknikler, tarih);
  const k = kurallar(kural, tarih);
  // Günün ısınması: kütüphaneden dört ısınma (tarih + teknikler); "Başka öner" ötelemeyi artırır
  const [oteleme, setOteleme] = useState(0);
  const isinma = useMemo(() => {
    const harita = new Map(veri.isinmalar.map((x) => [x.ders, x]));
    return gununIsinmasi(tarih, teknikler, oteleme).map((b): RutinBlokVerisi => ({ ...harita.get(b.ders)!, ...b }));
  }, [veri.isinmalar, tarih, teknikler, oteleme]);

  const teoriBugun = bugun ? (p.teori[bugun] ?? 0) : 0;
  return (
    <div className="space-y-12">
      <GunSeridi gv={gv} k={k} teori={teoriBugun} siraVar={!!plan.sira} />
      <MolaNotu bugun={bugun} />

      <section id="isinma" className="scroll-mt-24 space-y-5" aria-labelledby="isinma-baslik">
        <AdimBasligi no={1} id="isinma-baslik" baslik="Isınma" sure={`${k.isinmaDk} dk`} tamam={gv[0].tamam}>
          Isınma kütüphanesinden bugün için dört farklı ısınma: sol el açılışı, bugünkü derslerine uyan iki ısınma ve müzikal bir
          kapanış. Her gün başka ısınmalar gelir. Zamanlayıcı tab çalarken işler, süre dolunca sıradaki blok açılır.
        </AdimBasligi>
        {/* Isınma değişince oynatıcı ve sayaç sıfırlanır */}
        <RutinOynatici key={isinma.map((x) => x.ders).join(" ")} bloklar={isinma} onBaska={() => setOteleme((n) => n + 1)} />
        <IsinmaKutuphanesi isinmalar={veri.isinmalar} bugunkuler={isinma.map((x) => x.ders)} teknikler={veri.teknikler} />
      </section>

      <TeknikAdimi veri={veri} plan={plan} secili={teknikler} gorev={gv[1]} k={k} bugun={bugun} />

      <KulakSapAdimi yollar={veri.yollar} bugun={teoriBugun} seviye={plan.yolum.seviye} />

      <SarkiAdimi gorev={gv[2]} k={k} bugun={bugun} eslikler={veri.eslikler} />
    </div>
  );
}

/** Üstteki dört adım: bugünkü durum ve adımlara atlama. Kulak ve sap adımı gösterimdir (günlük görev değil). */
function GunSeridi({ gv, k, teori, siraVar }: { gv: Gorev[]; k: ReturnType<typeof kurallar>; teori: number; siraVar: boolean }) {
  const kulak: Gorev = {
    ad: "Kulak, ritim ve sap",
    deger: teori,
    hedef: KULAK_HEDEF,
    birim: "adım",
    tamam: teori >= KULAK_HEDEF,
    href: "#kulak",
  };
  const adimlar = [
    {
      no: 1,
      ad: "Isınma",
      alt: "Kütüphaneden bugünün dört ısınması",
      sure: `${k.isinmaDk} dk`,
      href: "#isinma",
      g: gv[0],
    },
    {
      no: 2,
      ad: gv[1].ad,
      alt: siraVar ? "Seviye Yolu'nda sıradaki dersler" : gv[1].ad === "Teknik" ? "Seviyeni ya da tekniklerini seç" : "Seçtiğin kurslarda",
      sure: `${k.teknikDk} dk`,
      href: "#teknik",
      g: gv[1],
    },
    {
      no: 3,
      ad: "Kulak, ritim ve sap",
      alt: "Kulak, Ritim ve Klavye yolunda",
      sure: "5 dk",
      href: "#kulak",
      g: kulak,
    },
    {
      no: 4,
      ad: "Şarkı ve doğaçlama",
      alt: "Kalan sürede",
      sure: `≥ ${k.sarkiDk} dk`,
      href: "#sarki",
      g: gv[2],
    },
  ];
  return (
    <nav aria-label="Bugünkü çalışma" className="card p-4 sm:p-5" data-gun-seridi>
      <p className="text-[13px] font-semibold text-muted">Bugünkü çalışma · yaklaşık {k.isinmaDk + k.teknikDk + 5 + k.sarkiDk + 5} dakika</p>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {adimlar.map((a) => {
          const g = a.g;
          const yuzde = Math.min(100, (g.deger / Math.max(1, g.hedef)) * 100);
          return (
            <li key={a.no}>
              <a href={a.href} className={`flex h-full flex-col rounded-2xl border p-4 transition hover:bg-ink/[0.06] ${g.tamam ? "border-ok/50 bg-ok/[0.06]" : "border-ink/10 bg-ink/[0.03]"}`}>
                <span className="flex items-center gap-3">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${g.tamam ? "bg-ok text-ok-ink" : "bg-ink/[0.08]"}`}>
                    {g.tamam ? <Check size={15} strokeWidth={3} aria-label="tamam" /> : a.no}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold leading-tight">{a.ad}</span>
                    <span className="block truncate text-xs text-muted">{a.alt}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{a.sure}</span>
                </span>
                <span className="mt-3 flex items-center gap-2 text-xs tabular-nums text-muted">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
                    <span className={`block h-full rounded-full ${g.tamam ? "bg-ok" : "bar-fill"}`} style={{ width: `${yuzde}%` }} />
                  </span>
                  {Math.min(g.deger, g.hedef)}/{g.hedef}
                  {g.birim ? ` ${g.birim}` : " şarkı"}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function AdimBasligi({ no, id, baslik, sure, tamam, children }: { no: number; id: string; baslik: string; sure: string; tamam: boolean; children: React.ReactNode }) {
  return (
    <header className="flex items-start gap-4">
      <span className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-semibold ${tamam ? "bg-ok text-ok-ink" : "bg-ink text-bg"}`} aria-hidden>
        {tamam ? <Check size={18} strokeWidth={3} /> : no}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="baslik-orta flex flex-wrap items-baseline gap-x-3">
          {baslik}
          <span className="text-base font-semibold text-muted">{sure}</span>
        </h2>
        <p className="mt-1 max-w-3xl text-[15px] text-muted">{children}</p>
      </div>
    </header>
  );
}

/** Isınma kütüphanesi: 26 ısınma, gruplara göre; bugünkü dört ısınma işaretli. Her biri kendi dersini açar. */
function IsinmaKutuphanesi({ isinmalar, bugunkuler, teknikler }: { isinmalar: IsinmaVerisi[]; bugunkuler: string[]; teknikler: RutinVerisi["teknikler"] }) {
  const ad = (id: TeknikId) => teknikler.find((t) => t.id === id)?.ad ?? id;
  const gruplar = Object.keys(ISINMA_GRUBU_ADI) as IsinmaGrubu[];
  return (
    <details className="card group p-4 sm:p-5" data-isinma-kutuphanesi>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
        <span>
          Isınma kütüphanesi <span className="font-normal text-muted">· {isinmalar.length} ısınma, istediğini aç</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-muted transition group-open:rotate-90" aria-hidden />
      </summary>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        {gruplar.map((g) => (
          <div key={g}>
            <p className="px-2 text-[13px] font-semibold text-muted">{ISINMA_GRUBU_ADI[g]}</p>
            <ul className="mt-1">
              {isinmalar
                .filter((x) => x.grup === g)
                .map((x) => (
                  <li key={x.ders}>
                    <Link href={x.href} className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-ink/[0.05]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {x.tur} <span className="font-normal text-muted">· {x.baslik}</span>
                        </span>
                        <span className="block truncate text-xs text-muted">{x.teknikler.length ? x.teknikler.map(ad).join(", ") : "Genel"}</span>
                      </span>
                      {bugunkuler.includes(x.ders) && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-ink">bugün</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

const formatDk = (dk: number) => `${String(dk).replace(".", ",")} dk`;

function RutinOynatici({ bloklar, onBaska }: { bloklar: RutinBlokVerisi[]; onBaska: () => void }) {
  const rutin = { bloklar, dakika: bloklar.reduce((n, x) => n + x.dakika, 0) };
  const [idx, setIdx] = useState(0);
  const [kalan, setKalan] = useState(() => Math.round(rutin.bloklar[0].dakika * 60));
  const kalanRef = useRef(Math.round(rutin.bloklar[0].dakika * 60));
  const [acik, setAcik] = useState(false);
  const [caliyor, setCaliyor] = useState(false);
  const [bitti, setBitti] = useState(false);
  const [devam, setDevam] = useState<DevamKomutu | undefined>(undefined);
  const blok = rutin.bloklar[idx];
  const kaynak = useMemo<TabSource>(() => ({ kind: "tex", tex: blok.tex }), [blok.tex]);

  // Çalma süresi bloğun dersine yazılır (Kromatik Isınma; günlük "Isınma" görevi bu süreyi sayar)
  const bekleyen = useRef(0);
  const bpmRef = useRef(blok.bpm);
  const blokRef = useRef(blok);
  useEffect(() => {
    blokRef.current = blok;
  }, [blok]);
  const yaz = useCallback(() => {
    if (bekleyen.current <= 0) return;
    const b = blokRef.current;
    addPracticeTime(lessonKey(RUTIN_KURSU, b.ders), bekleyen.current, bpmRef.current, b.hedefDk * 60);
    bekleyen.current = 0;
  }, []);

  const git = useCallback(
    (i: number, cal: boolean) => {
      yaz();
      const j = Math.max(0, Math.min(rutin.bloklar.length - 1, i));
      setIdx(j);
      kalanRef.current = Math.round(rutin.bloklar[j].dakika * 60);
      setKalan(kalanRef.current);
      setBitti(false);
      setCaliyor(false);
      setDevam((x) => ({ n: (x?.n ?? 0) + 1, oynat: cal ? "cal" : undefined }));
    },
    [rutin.bloklar, yaz],
  );

  // Zamanlayıcı: rutin açıkken ve tab çalarken geri sayar; süre dolunca sıradaki blok açılır ve çalmaya başlar
  const sayac = useRef({ acik, caliyor, idx });
  useEffect(() => {
    sayac.current = { acik, caliyor, idx };
  });
  useEffect(() => {
    const id = window.setInterval(() => {
      const { acik: a, caliyor: c, idx: i } = sayac.current;
      if (c) {
        bekleyen.current += 1;
        if (bekleyen.current >= KAYIT_ARALIGI) yaz();
      }
      if (!a || !c || kalanRef.current <= 0) return;
      kalanRef.current -= 1;
      setKalan(kalanRef.current);
      if (kalanRef.current > 0) return;
      // Süre doldu: sıradaki blok açılır ve çalmaya başlar; son bloktan sonra rutin biter
      if (i + 1 < rutin.bloklar.length) git(i + 1, true);
      else {
        yaz();
        setAcik(false);
        setBitti(true);
        setDevam((x) => ({ n: (x?.n ?? 0) + 1, oynat: "dur" }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [git, rutin.bloklar.length, yaz]);
  useEffect(() => {
    const onHide = () => yaz();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      yaz();
    };
  }, [yaz]);

  const baslatDurdur = () => {
    if (acik) {
      setAcik(false);
      setDevam((x) => ({ n: (x?.n ?? 0) + 1, oynat: "dur" }));
      return;
    }
    if (bitti) git(0, true);
    else setDevam((x) => ({ n: (x?.n ?? 0) + 1, oynat: "cal" }));
    setAcik(true);
  };

  const toplam = Math.round(blok.dakika * 60);
  const gecenToplam = rutin.bloklar.slice(0, idx).reduce((n, b) => n + b.dakika * 60, 0) + (toplam - kalan);
  const rutinToplam = rutin.dakika * 60;

  return (
    <section className="min-w-0 space-y-4" aria-label="Rutin oynatıcı" data-rutin-oynatici>
      <div className="card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-muted">
              Günün ısınması · Blok {idx + 1}/{rutin.bloklar.length} · {blok.tur}
            </p>
            <h2 className="mt-0.5 text-[clamp(1.25rem,1.05rem+0.6vw,1.6rem)] font-semibold leading-tight">{blok.baslik}</h2>
            <p className="mt-1 text-sm text-muted">{blok.odak}</p>
            <p className="mt-1 text-xs text-muted">
              Metronom: {blok.bpm} BPM ile başla, öneri {blok.bpmAralik[0]}–{blok.bpmAralik[1]} BPM ·{" "}
              <Link href={blok.href} className="underline underline-offset-2 hover:text-accent">
                Dersi aç
              </Link>
            </p>
          </div>
          <div className="flex w-full max-w-[20rem] shrink-0 flex-col gap-2" role="group" aria-label="Isınma zamanlayıcısı">
            <div className="flex items-baseline justify-between text-sm tabular-nums">
              <span className="text-2xl font-semibold" data-blok-kalan>
                {formatClock(kalan)}
              </span>
              <span className="text-muted">
                Isınma {formatClock(Math.round(gecenToplam))} / {formatClock(rutinToplam)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden>
              <div className="bar-fill h-full rounded-full transition-all" style={{ width: `${((toplam - kalan) / toplam) * 100}%` }} />
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => git(idx - 1, acik)} disabled={idx === 0} className="btn-secondary h-9 w-9 !px-0" aria-label="Önceki blok" title="Önceki blok">
                <ChevronLeft size={16} />
              </button>
              <button type="button" onClick={baslatDurdur} className="btn-primary h-9 flex-1 px-4 text-sm" data-rutin-baslat aria-pressed={acik}>
                {acik ? <Pause size={15} /> : <Play size={15} />} {acik ? "Isınmayı duraklat" : bitti ? "Isınmayı yeniden çal" : "Isınmayı başlat"}
              </button>
              <button type="button" onClick={() => git(idx + 1, acik)} disabled={idx === rutin.bloklar.length - 1} className="btn-secondary h-9 w-9 !px-0" aria-label="Sonraki blok" title="Sonraki blok">
                <ChevronRight size={16} />
              </button>
              <button type="button" onClick={() => git(idx, false)} className="btn-secondary h-9 w-9 !px-0" aria-label="Bloğu baştan al" title="Bloğu baştan al">
                <RotateCcw size={15} />
              </button>
            </div>
            <p className="text-[11px] leading-snug text-muted">Zamanlayıcı tab çalarken işler; süre dolunca sıradaki blok açılır ve çalmaya başlar.</p>
          </div>
        </div>
        {/* Bloklar yatay şeritte: tab soldan sağa bütün genişliği kullansın */}
        <ol className="grid grid-cols-2 gap-1.5 border-t border-ink/[0.08] pt-3 lg:grid-cols-4" aria-label="Bloklar">
          {rutin.bloklar.map((b, i) => (
            <li key={b.ders} className="min-w-0">
              <button
                type="button"
                onClick={() => git(i, acik)}
                aria-current={i === idx ? "step" : undefined}
                className={`flex h-full w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${i === idx ? "bg-accent text-accent-ink" : "bg-ink/[0.03] hover:bg-ink/[0.07]"}`}
              >
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i === idx ? "bg-black/20" : i < idx ? "bg-ok text-ok-ink" : "bg-ink/10"}`}>
                  {i < idx ? <Check size={12} strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{b.tur}</span>
                  <span className={`block truncate text-xs tabular-nums ${i === idx ? "opacity-85" : "text-muted"}`}>
                    {formatDk(b.dakika)} · {b.bpm} BPM
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>Toplam {formatDk(rutin.dakika)} · dört farklı ısınma, sırayla</span>
          <button type="button" onClick={onBaska} className="inline-flex items-center gap-1 font-semibold text-[color:var(--link)] hover:underline" data-baska-oner>
            <RotateCcw size={12} aria-hidden /> Başka öner
          </button>
        </p>
      </div>
      {bitti && (
        <p className="card border-ok/40 p-4 text-sm font-semibold text-ok" role="status">
          <Check size={16} className="mr-1 inline" aria-hidden /> Isınma bitti. Sıradaki adım: seçtiğin teknikler (aşağıda).
        </p>
      )}
      <TabPlayer
        source={kaynak}
        compact
        guitarProgram={blok.guitarProgram}
        devam={devam}
        onBpmChange={(b) => (bpmRef.current = b)}
        onPlayingChange={setCaliyor}
      />
    </section>
  );
}

/** Kaldığın ders: en son çalıştığın ders (bitmediyse), bittiyse ondan sonraki ilk bitmemiş ders; hiç çalışmadıysan ilk ders */
function kaldiginDers(dersler: TeknikDersi[], p: ReturnType<typeof useProgress>): { ders: TeknikDersi; durum: "kaldigin" | "siradaki" | "baslangic"; bitti: number } | null {
  if (!dersler.length) return null;
  const e = (d: TeknikDersi) => p.exercises[d.key];
  const bitti = dersler.filter((d) => e(d)?.completed).length;
  const son = dersler.filter((d) => e(d)?.lastPracticedAt).sort((a, b) => e(b).lastPracticedAt.localeCompare(e(a).lastPracticedAt))[0];
  if (son && !e(son).completed) return { ders: son, durum: "kaldigin", bitti };
  const bas = son ? dersler.indexOf(son) + 1 : 0;
  const sonraki = [...dersler.slice(bas), ...dersler.slice(0, bas)].find((d) => !e(d)?.completed);
  return { ders: sonraki ?? dersler[dersler.length - 1], durum: son ? "siradaki" : "baslangic", bitti };
}
const DURUM_ADI = {
  kaldigin: "Kaldığın yer",
  siradaki: "Sıradaki",
  baslangic: "Başlangıç",
} as const;
/** Teknik seçicinin grupları: önce temel (L1–L3), sonra ileri (L4–L5) */
const TEKNIK_GRUPLARI: { ad: string; alt: string; seviyeler: Level[] }[] = [
  { ad: "Temel", alt: "L1–L3, önce bunlar", seviyeler: ["L1", "L2", "L3"] },
  {
    ad: "İleri",
    alt: "L4–L5, temel teknikler oturunca",
    seviyeler: ["L4", "L5"],
  },
];

/** Mola hatırlatıcısı: bugünkü toplam çalışma her 25 dakikayı geçtiğinde kısa bir mola önerir (Pomodoro benzeri) */
function MolaNotu({ bugun }: { bugun: string | null }) {
  const p = useProgress();
  const defter = useDefter();
  const gun = bugun ? gunler(p, defter).get(bugun) : undefined;
  const dk = gun ? Math.floor((gun.egzersiz + gun.serbest) / 60) : 0;
  if (dk < MOLA_DK) return null;
  return (
    <p className="card flex items-center gap-3 p-4 text-sm" role="status" data-mola>
      <Coffee size={18} className="shrink-0 text-accent" aria-hidden />
      <span>
        Bugün <span className="font-semibold tabular-nums">{dk} dakika</span> çaldın. Her {MOLA_DK} dakikada bir 3–5 dakika mola ver: elini aç, bileğini gevşet, su iç. Kısa molalar kas yorgunluğunu ve
        tendon zorlanmasını önler.
      </span>
    </p>
  );
}

/** 3 · Kulak ve sap: Kulak Eğitimi ve Klavye Görselleştirme yollarında sıradaki geçilmemiş adım; her gün ikişer adım öner */
function KulakSapAdimi({ yollar, bugun, seviye }: { yollar: RutinVerisi["yollar"]; bugun: number; seviye: Level | null }) {
  const p = useProgress();
  return (
    <section id="kulak" className="scroll-mt-24 space-y-5" aria-labelledby="kulak-baslik" data-kulak-sap>
      <AdimBasligi no={3} id="kulak-baslik" baslik="Kulak, ritim ve sap" sure="5 dk" tamam={bugun >= KULAK_HEDEF}>
        Her gün kısa bir pratik: Kulak Eğitimi&apos;nde aralık ve akor tanıma, Ritim&apos;de okuma ve zamanlama, Klavye&apos;de notaları sapta bulma. Her yolda {seviye ? "seviyendeki" : "kaldığın"}{" "}
        sıradaki adım gösterilir ve yeni pencerede açılır; bugün herhangi {KULAK_HEDEF} adım geçmen yeterli.
      </AdimBasligi>
      <ul className="grid gap-3 md:grid-cols-3">
        {yollar.map((y) => {
          const gecti = (kod: string) => !!p.steps[`${y.slug}/${kod}`]?.passed;
          const sira = siradakiAdim(y.adimlar, gecti, seviye);
          const bitti = y.adimlar.filter((a) => gecti(a.kod)).length;
          return (
            <li key={y.slug} className="card flex flex-col gap-3 p-4 sm:p-5" data-kulak-yol={y.slug}>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-muted">
                  {y.ad} ·{" "}
                  <span className="tabular-nums">
                    {bitti}/{y.adimlar.length}
                  </span>{" "}
                  adım
                </p>
                {sira ? (
                  <>
                    <p className="mt-1 truncate font-semibold">{sira.ad}</p>
                    <p className="truncate text-xs text-muted">
                      {sira.seviye ? `${sira.seviye} · ` : ""}
                      {sira.bolum}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 font-semibold text-ok">Yolun bütün ana adımları tamam. Tekrar için istediğin adımı aç.</p>
                )}
              </div>
              <div className="mt-auto flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
                  <span
                    className="bar-fill block h-full rounded-full"
                    style={{
                      width: `${(bitti / Math.max(1, y.adimlar.length)) * 100}%`,
                    }}
                  />
                </span>
                <a
                  href={sira ? `/teori/yol/${y.slug}/${encodeURIComponent(sira.kod)}` : `/teori/yol/${y.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="btn-primary h-10 shrink-0 px-4 text-sm"
                  aria-label={sira ? `${y.ad}: ${sira.ad} adımını yeni pencerede aç` : `${y.ad} yolunu yeni pencerede aç`}
                >
                  {sira ? "Aç" : "Yol"} <ExternalLink size={13} aria-hidden />
                </a>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted" role="status">
        Bugün geçtiğin adım: <span className="font-semibold tabular-nums text-text">{bugun}</span> / {KULAK_HEDEF}
      </p>
    </section>
  );
}

/** Seviye Yolu modu: seviyenin sıradaki dersleri, sırayla; ilki "Şimdi". Ders bitince (süresi dolunca) sıradaki gelir. */
function YolKuyrugu({ plan, yolSirasi, gorev, k }: { plan: BugunPlani; yolSirasi: YolSirasi; gorev: Gorev; k: ReturnType<typeof kurallar> }) {
  const p = useProgress();
  const secilen = plan.yolum.seviye!;
  const sira = plan.sira!;
  const { bitti, toplam } = seviyeIlerlemesi(yolSirasi.seviye[secilen], p);
  const yuzde = toplam ? Math.round((bitti / toplam) * 100) : 0;
  return (
    <div className="card space-y-4 p-4 sm:p-5" data-yol-kuyrugu>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex min-w-0 flex-1 items-center gap-2 text-[15px]">
          <Route size={17} className="shrink-0 text-accent" aria-hidden />
          <span className="font-semibold">
            Seviye Yolu · {secilen} {SEVIYE[secilen].ad}
          </span>
          <span className="tabular-nums text-muted">
            · {bitti}/{toplam} ders · %{yuzde}
          </span>
        </p>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">Seviye</span>
          <select value={secilen} onChange={(e) => yolumYaz({ seviye: e.target.value as Level })} className="h-9 rounded-lg border border-ink/15 bg-[var(--panel)] px-2 text-sm font-semibold" data-seviye-degistir>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l} · {SEVIYE[l].ad}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => yolumYaz({ mod: "kendi" })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--link)] hover:underline" data-kendim-secerim>
          <ListChecks size={15} aria-hidden /> Teknikleri kendim seçeceğim
        </button>
      </div>

      {sira.seviye !== secilen && (
        <p className="rounded-xl bg-ok/[0.08] px-3 py-2 text-sm" role="status">
          {secilen} seviyesinin bütün dersleri tamam. Dersler artık {sira.seviye} {SEVIYE[sira.seviye].ad} seviyesinden geliyor.{" "}
          <button type="button" onClick={() => yolumYaz({ seviye: sira.seviye })} className="font-semibold text-[color:var(--link)] hover:underline">
            {sira.seviye}&apos;e geç
          </button>
        </p>
      )}

      {sira.dersler.length ? (
        <ol className="space-y-2" aria-label="Sıradaki dersler">
          {sira.dersler.map((d, i) => {
            const { kurs, href } = yolDersiAdresi(d);
            const ilk = i === 0;
            return (
              <li key={d.k}>
                <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border px-3 py-2.5 sm:flex-nowrap ${ilk ? "border-accent/50 bg-accent/[0.07]" : "border-ink/10 bg-ink/[0.03]"}`} data-yol-dersi={d.k}>
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${ilk ? "bg-accent text-accent-ink" : "bg-ink/[0.08]"}`}>{i + 1}</span>
                  <UygulamaSimgesi simge={kursSimgesi(kurs)} boyut={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold leading-tight">{d.a}</span>
                    <span className="block truncate text-xs text-muted">
                      {ilk ? "Şimdi · " : ""}
                      {yolSirasi.kurslar[kurs] ?? kurs} · {d.c}
                    </span>
                  </span>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener"
                    className={`${ilk ? "btn-primary" : "btn-secondary"} h-9 shrink-0 px-4 text-sm`}
                    aria-label={`${d.a} dersini yeni pencerede aç`}
                    data-yol-ac
                  >
                    {ilk ? <Play size={14} aria-hidden /> : null} {ilk ? "Başla" : "Aç"} <ExternalLink size={13} aria-hidden />
                  </a>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm font-semibold text-ok" role="status">
          Seviye Yolu&apos;nun bütün tablı dersleri tamam. Tekrar için Seviye Yolu&apos;ndan istediğin alt bölümü aç.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.08] pt-3 text-sm">
        <span className="text-muted">
          Bir ders süresi dolunca tamamlanır, sıradaki gelir. Bütün sıra:{" "}
          <Link href={`/seviye/${secilen}`} className="font-semibold text-[color:var(--link)] hover:underline">
            Seviye Yolu › {secilen}
          </Link>
        </span>
        <span className="flex min-w-40 items-center gap-2 tabular-nums">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
            <span className={`block h-full rounded-full ${gorev.tamam ? "bg-ok" : "bar-fill"}`} style={{ width: `${Math.min(100, (gorev.deger / gorev.hedef) * 100)}%` }} />
          </span>
          <span className="font-semibold">
            {Math.min(gorev.deger, gorev.hedef)}/{k.teknikDk} dk
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * 2 · Teknik. Varsayılan (Seviye Yolu modu, 04.12.2026): seviyenin sıradaki dersleri, sırayla; seçim yok. İlk açılışta seviye
 * sorulur. "Kendim seçeceğim" modunda eskisi gibi istediğin kadar teknik seç; her teknik tek satır: kaldığın ders.
 */
function TeknikAdimi({ veri, plan, secili, gorev, k, bugun }: { veri: RutinVerisi; plan: BugunPlani; secili: TeknikId[]; gorev: Gorev; k: ReturnType<typeof kurallar>; bugun: string | null }) {
  const p = useProgress();
  const defter = useDefter();
  const gun = bugun ? gunler(p, defter).get(bugun) : undefined;
  const satirlar = veri.teknikler.filter((t) => secili.includes(t.id));
  const degistir = (id: TeknikId) => bugun && teknikleriYaz(bugun, secili.includes(id) ? secili.filter((x) => x !== id) : [...secili, id]);
  const dk = (id: TeknikId) => Math.floor((teknik(id)?.kurslar ?? []).reduce((n, c) => n + (gun?.kurs[c] ?? 0), 0) / 60);
  if (plan.yolum.mod === "yol")
    return (
      <section id="teknik" className="scroll-mt-24 space-y-5" aria-labelledby="teknik-baslik" data-teknik-adimi>
        <AdimBasligi no={2} id="teknik-baslik" baslik="Teknik" sure={`${k.teknikDk} dk`} tamam={gorev.tamam}>
          {plan.sira ? (
            <>
              Seviye Yolu&apos;nda sıradaki dersler, sırayla: seçim yapman gerekmez. Birinciyle başla; ders bitince sıradaki gelir. Bu derslerde toplam {k.teknikDk} dakika günün Teknik görevini
              tamamlar.
            </>
          ) : (
            <>Seviyeni bir kez seç; o seviyenin dersleri her gün Seviye Yolu sırasıyla burada gelir.</>
          )}
        </AdimBasligi>
        {plan.sira ? <YolKuyrugu plan={plan} yolSirasi={veri.yolSirasi} gorev={gorev} k={k} /> : <SeviyeSecici sira={veri.yolSirasi} />}
      </section>
    );
  return (
    <section id="teknik" className="scroll-mt-24 space-y-5" aria-labelledby="teknik-baslik" data-teknik-adimi>
      <AdimBasligi no={2} id="teknik-baslik" baslik="Teknik" sure={`${k.teknikDk} dk`} tamam={gorev.tamam}>
        Bugün çalışacağın teknikleri seç; seçimin ertesi gün de kalır. Önce temel teknikler: rozet, tekniğin Seviye Yolu&apos;nda başladığı seviyedir. Her tekniğin yanında kaldığın ders var,
        &quot;Aç&quot; onu kursunda yeni pencerede açar. Seçtiğin tekniklerde toplam {k.teknikDk} dakika görevi tamamlar.{" "}
        <button type="button" onClick={() => yolumYaz({ mod: "yol" })} className="inline-flex items-center gap-1 font-semibold text-[color:var(--link)] hover:underline" data-yola-don>
          <Route size={14} aria-hidden /> Seviye Yolu sırasına dön
        </button>
      </AdimBasligi>

      <div className="card space-y-4 p-4 sm:p-5" data-teknik-sec>
        {TEKNIK_GRUPLARI.map((grup) => {
          const liste = veri.teknikler.filter((x) => grup.seviyeler.includes(x.seviye ?? "L1"));
          if (!liste.length) return null;
          return (
            <div key={grup.ad}>
              <p className="text-[13px] font-semibold text-muted">
                {grup.ad} <span className="font-normal">· {grup.alt}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`${grup.ad} teknikler`}>
                {liste.map((x) => {
                  const on = secili.includes(x.id);
                  return (
                    <button
                      key={x.id}
                      type="button"
                      aria-pressed={on}
                      disabled={!bugun}
                      onClick={() => degistir(x.id)}
                      data-teknik={x.id}
                      className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${on ? "border-accent bg-accent text-accent-ink" : "border-ink/10 bg-ink/[0.05] hover:bg-ink/10"}`}
                    >
                      {on ? <Check size={13} strokeWidth={3} className="mr-1 inline" aria-hidden /> : <Plus size={13} className="mr-1 inline" aria-hidden />}
                      {x.ad}
                      {x.seviye && (
                        <span className={`ml-1.5 rounded-full px-1.5 py-px text-[11px] tabular-nums ${on ? "bg-black/15" : "bg-ink/10 text-muted"}`} title={SEVIYE[x.seviye].ad}>
                          {x.seviye}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {satirlar.length ? (
        <ul className="card divide-y divide-ink/[0.08] p-2" aria-label="Bugünkü teknikler ve kaldığın dersler">
          {satirlar.map((t) => {
            const kd = kaldiginDers(t.dersler, p);
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:flex-nowrap" data-teknik-satiri={t.id}>
                <span className="w-44 shrink-0 font-semibold">{t.ad}</span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {kd ? (
                    <>
                      <span className="text-muted">
                        {DURUM_ADI[kd.durum]} · {kd.ders.sinav ? "Sınav" : `Ders ${kd.ders.kod}`} ·{" "}
                      </span>
                      <span className="font-semibold">{kd.ders.ad}</span>
                      <span className="text-muted">
                        {" "}
                        · {kd.bitti}/{t.dersler.length} ders tamam
                      </span>
                    </>
                  ) : (
                    <span className="text-muted">Bu teknikte tablı ders yok.</span>
                  )}
                </span>
                <span className="shrink-0 text-sm tabular-nums text-muted">bugün {dk(t.id)} dk</span>
                {kd && (
                  <a href={kd.ders.href} target="_blank" rel="noopener" className="btn-primary h-9 shrink-0 px-4 text-sm" aria-label={`${t.ad}: ${kd.ders.ad} dersini yeni pencerede aç`} data-teknik-ac>
                    Aç <ExternalLink size={13} aria-hidden />
                  </a>
                )}
                <a href={t.href} target="_blank" rel="noopener" className="shrink-0 text-sm font-semibold text-[color:var(--link)] hover:underline" aria-label={`${t.ad} kursunu yeni pencerede aç`}>
                  Kurs
                </a>
              </li>
            );
          })}
          <li className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
            <span className="text-muted">Bugün seçtiğin tekniklerde</span>
            <span className="flex min-w-40 items-center gap-2 tabular-nums">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
                <span className={`block h-full rounded-full ${gorev.tamam ? "bg-ok" : "bar-fill"}`} style={{ width: `${Math.min(100, (gorev.deger / gorev.hedef) * 100)}%` }} />
              </span>
              <span className="font-semibold">
                {Math.min(gorev.deger, gorev.hedef)}/{gorev.hedef} dk
              </span>
            </span>
          </li>
        </ul>
      ) : (
        <p className="card p-5 text-sm text-muted" role="status">
          Yukarıdan bugün çalışacağın teknikleri seç; her biri kaldığın dersle burada bir satır olarak görünür.
        </p>
      )}
    </section>
  );
}

/** 3 · Şarkı ve parça: Songsterr'de ara ve aç, şarkıyı "Çalıştığım şarkılar"a ekle; Songsterr'de çalınan süre elle girilir
 *  (uygulama dışında ölçülemez) ve günün Şarkı görevine sayılır (oyun.ts › gunler: defterin elle süresi). */
function SarkiAdimi({ gorev, k, bugun, eslikler }: { gorev: Gorev; k: ReturnType<typeof kurallar>; bugun: string | null; eslikler: RutinVerisi["eslikler"] }) {
  const defter = useDefter();
  // Bugünün eşliği: tarihe göre (aynı gün hep aynı); doğaçlamada çalınan süre "sarki:dogaclama/…" kaydına elle yazılır
  const eslik = gununEsligi(eslikler, bugun);
  const eslikKaydi: KayitBilgisi | null = eslik
    ? {
        id: `sarki:dogaclama/${eslik.slug}`,
        tur: "sarki",
        baslik: eslik.ad,
        altBaslik: `Doğaçlama · ${eslik.ton}`,
        href: `/sarkilar/dogaclama/${eslik.slug}`,
      }
    : null;
  const eslikDk = eslikKaydi ? Math.floor((defter.kayitlar[eslikKaydi.id]?.oturumlar ?? []).filter((o) => o.tarih === bugun).reduce((n, o) => n + o.sure, 0) / 60) : 0;
  const [ad, setAd] = useState("");
  const [sanatci, setSanatci] = useState("");
  const [baglanti, setBaglanti] = useState("");
  const [son, setSon] = useState<string | null>(null);
  const kim = sanatci.trim();
  const baslik = ad.trim();
  const link = songsterrBaglantisi(baglanti.trim()) ? baglanti.trim() : null;
  const linkHatali = !!baglanti.trim() && !link;
  const arama = link ?? `${kim} ${baslik}`.trim();
  const bilgi = (x: Kayit): KayitBilgisi => ({ id: x.id, tur: x.tur, baslik: x.baslik, altBaslik: x.altBaslik, href: x.href });
  const ekle = () => {
    if (!baslik || !kim) return;
    if (!baslik || !kim || linkHatali) return;
    const b = songsterrKaydi(baslik, kim, link ?? songsterrAdresi(`${kim} ${baslik}`));
    defterIsle((v) => durumAyarla(v, b, "devam"));
    setSon(b.baslik);
    setAd("");
    setSanatci("");
    setBaglanti("");
  };
  const sarkilar = Object.values(defter.kayitlar).filter((x) => x.tur === "sarki");
  const calistigim = sarkilar.filter((x) => x.durum === "devam").sort((a, b) => b.guncellendi.localeCompare(a.guncellendi)).slice(0, 6);
  const liste = defter.liste.map((id) => defter.kayitlar[id]).filter((x): x is Kayit => !!x && x.tur === "sarki" && x.durum !== "devam").slice(0, 4);
  const bugunDk = (x: Kayit) => Math.floor(x.oturumlar.filter((o) => o.tarih === bugun).reduce((n, o) => n + o.sure, 0) / 60);
  const alan = "h-10 rounded-full border border-ink/10 bg-[var(--bg)] px-4 text-sm placeholder:text-muted";
  const ac = (x: Kayit, cls: string, icerik: React.ReactNode) =>
    disKayit(x.id) ? (
      <SongsterrBag q={x.href} onAc={() => defterIsle((v) => kayitAc(v, bilgi(x)))} className={cls}>
        {icerik}
      </SongsterrBag>
    ) : (
      <Link href={x.href} className={cls}>
        {icerik}
      </Link>
    );
  return (
    <section id="sarki" className="scroll-mt-24 space-y-5" aria-labelledby="sarki-baslik" data-sarki-adimi>
      <AdimBasligi no={4} id="sarki-baslik" baslik="Şarkı ve doğaçlama" sure={`≥ ${k.sarkiDk} dk`} tamam={gorev.tamam}>
        Kalan sürede müzik yap: kendi şarkıların ya da günün eşliği üzerine doğaçlama. Şarkıyı Songsterr&apos;de ara, aç ve buraya ekle; çaldığın süreyi düğmelerle yaz. Bir şarkıda ya da eşlikte en az{" "}
        {k.sarkiDk} dakika görevi tamamlar.
      </AdimBasligi>

      {eslik && eslikKaydi && (
        <div className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5" data-gunun-eslik>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-muted">Bugünün eşliği · doğaçlama</p>
            <p className="mt-0.5 truncate font-semibold">{eslik.ad}</p>
            <p className="truncate text-xs text-muted">
              {eslik.tur} · {eslik.ton} · {eslik.bpm} BPM · bugün <span className="tabular-nums">{eslikDk} dk</span>
            </p>
          </div>
          <a href={eslikKaydi.href} target="_blank" rel="noopener" className="btn-primary h-10 shrink-0 px-4 text-sm" aria-label={`${eslik.ad} eşliğini yeni pencerede aç`}>
            Çal <ExternalLink size={13} aria-hidden />
          </a>
          <span className="flex gap-1" role="group" aria-label={`${eslik.ad}: doğaçlama süresini ekle`}>
            {[5, 10, 15].map((dk) => (
              <button
                key={dk}
                type="button"
                onClick={() => defterIsle((v) => sureEkle(durumAyarla(v, eslikKaydi, "devam"), eslikKaydi, dk * 60, { elle: true }))}
                className="h-10 rounded-full bg-ink/[0.06] px-3 text-xs font-semibold tabular-nums transition hover:bg-ink/[0.12]"
              >
                +{dk} dk
              </button>
            ))}
          </span>
        </div>
      )}

      <form
        className="card space-y-3 p-4 sm:p-5"
        aria-label="Songsterr'de ara ve ekle"
        onSubmit={(e) => {
          e.preventDefault();
          ekle();
        }}
        data-sarki-ekle
      >
        <p className="text-[13px] font-semibold text-muted">Songsterr&apos;de ara ve ekle</p>
        <div className="flex flex-wrap items-center gap-2">
          <input value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Şarkı adı" aria-label="Şarkı adı" className={`${alan} min-w-48 flex-[2]`} />
          <input value={sanatci} onChange={(e) => setSanatci(e.target.value)} placeholder="Sanatçı" aria-label="Sanatçı" className={`${alan} min-w-40 flex-1`} />
          <input
            value={baglanti}
            onChange={(e) => setBaglanti(e.target.value)}
            placeholder="Songsterr bağlantısı (isteğe bağlı)"
            aria-label="Songsterr bağlantısı"
            aria-invalid={linkHatali}
            className={`${alan} min-w-64 flex-[2] ${linkHatali ? "border-bad" : ""}`}
          />
          <SongsterrBag q={arama || undefined} className="btn-secondary h-10 px-4 text-sm" aria-label="Songsterr'de ara">
            <Search size={15} aria-hidden /> Songsterr&apos;de ara
          </SongsterrBag>
          <button type="submit" disabled={!baslik || !kim || linkHatali} className="btn-primary h-10 px-4 text-sm">
            <Plus size={15} aria-hidden /> Çalıştığım şarkılara ekle
          </button>
        </div>
        <p className="text-xs text-muted" role="status">
          {linkHatali ? "Bağlantı songsterr.com adresi olmalı. " : son ? `Eklendi: ${son}. ` : ""}Önce Songsterr&apos;de ara, şarkıyı bulunca adresini kopyalayıp buraya yapıştır: &quot;Songsterr&apos;de aç&quot; tam o şarkıyı açar. Bağlantı vermezsen ad ve sanatçıyla arama açılır.
        </p>
      </form>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card p-2 sm:p-3">
          <p className="px-3 pb-1 pt-2 text-[13px] font-semibold text-muted">Çalıştığım şarkılar · bugün</p>
          {calistigim.length ? (
            <ul className="divide-y divide-ink/[0.08]">
              {calistigim.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3" data-calistigim>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{x.baslik}</span>
                    <span className="block truncate text-xs text-muted">
                      {x.altBaslik} · bugün <span className="tabular-nums">{bugunDk(x)} dk</span>
                    </span>
                  </span>
                  {ac(x, "btn-secondary h-8 px-3 text-xs", <>{disKayit(x.id) ? "Songsterr'de aç" : "Aç"} <ExternalLink size={12} aria-hidden /></>)}
                  {disKayit(x.id) && (
                    <span className="flex gap-1" role="group" aria-label={`${x.baslik}: Songsterr'de çalınan süreyi ekle`}>
                      {[5, 10, 15].map((dk) => (
                        <button
                          key={dk}
                          type="button"
                          onClick={() => defterIsle((v) => sureEkle(v, bilgi(x), dk * 60, { elle: true }))}
                          className="h-8 rounded-full bg-ink/[0.06] px-2.5 text-xs font-semibold tabular-nums transition hover:bg-ink/[0.12]"
                        >
                          +{dk} dk
                        </button>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-3 text-sm text-muted">Henüz şarkı yok. Yukarıdan bir şarkı ekle.</p>
          )}
        </div>
        <div className="card h-fit p-3">
          <p className="px-3 pb-1 pt-2 text-[13px] font-semibold text-muted">Çalışma listem</p>
          {liste.length ? (
            <ul>
              {liste.map((x) => (
                <li key={x.id} className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-ink/[0.04]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{x.baslik}</span>
                    <span className="block truncate text-xs text-muted">{x.altBaslik}</span>
                  </span>
                  {ac(x, "btn-secondary h-7 shrink-0 px-2.5 text-xs", <>{disKayit(x.id) ? "Songsterr" : "Aç"} <ExternalLink size={11} aria-hidden /></>)}
                  <button type="button" onClick={() => defterIsle((v) => durumAyarla(v, bilgi(x), "devam"))} className="shrink-0 text-xs font-semibold text-[color:var(--link)] hover:underline">
                    Bugün çalış
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-sm text-muted">Liste boş.</p>
          )}
          <p className="flex flex-wrap gap-x-4 px-3 pb-2 pt-3 text-sm">
            <Link href="/profil#sarkilarim" className="metin-bag">
              Şarkılarım
            </Link>
            <Link href="/sarki-kutuphanesi" className="metin-bag">
              Şarkı Kütüphanesi
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

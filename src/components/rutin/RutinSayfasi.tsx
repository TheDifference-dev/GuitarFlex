"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, ChevronRight, ExternalLink, Pause, Play, Plus, RotateCcw, Search } from "lucide-react";
import SongsterrBag from "@/components/SongsterrBag";
import { songsterrAdresi, songsterrBaglantisi } from "@/lib/songsterr";
import TabPlayer, { type DevamKomutu, type TabSource } from "@/components/TabPlayer";
import { formatClock } from "@/components/CourseView";
import { RUTIN_KURSU, TEKNIK_PLANI, gununRutini, type GunKodu, type RutinBlok, type TeknikId } from "@/content/rutin";
import { lessonKey } from "@/content/courses";
import { addPracticeTime, today, useProgress } from "@/lib/progress";
import { defterIsle, disKayit, durumAyarla, kayitAc, songsterrKaydi, sureEkle, useDefter, type Kayit, type KayitBilgisi } from "@/lib/defter";
import { gorevler, gunler, kurallar, type Gorev, type GorevKurali } from "@/lib/oyun";
import { gununTeknigi, teknikListemYaz, teknikSec, useTeknikListem, useTeknikSecimi } from "@/lib/gunun-teknikleri";

export type RutinBlokVerisi = RutinBlok & { baslik: string; aciklama: string; tex: string; hedefDk: number; href: string; guitarProgram?: number };
/** Teknik adımının ders listesi: Teknik Egzersizler'deki tablı dersler, kurs sırasıyla */
export type TeknikDersi = { key: string; href: string; ad: string; kod: string; bolum: string; sinav: boolean; bpm: number };
export type RutinVerisi = {
  rutinler: { gun: GunKodu; ad: string; aciklama: string; dakika: number; bloklar: RutinBlokVerisi[] }[];
  /** Görünen kursu olan teknikler (seçim listesi) ve dersleri */
  teknikler: { id: TeknikId; ad: string; href: string; dersler: TeknikDersi[] }[];
  /** İçerik paketindeki görev kuralları (yoksa varsayılanlar) */
  kural: GorevKurali | null;
};

const VARSAYILAN_KURAL: GorevKurali = { egzersizDk: 35, kalkanGun: 7, kalkanMaks: 10, oyMaks: 10 };
const KAYIT_ARALIGI = 5;
const hic = () => () => {};

/** Yerel bugün (sunucuda null): rutin sırası tarayıcının saatine göre */
function useBugun(): string | null {
  return useSyncExternalStore(hic, today, () => null);
}

export default function RutinSayfasi({ veri, gunParam }: { veri: RutinVerisi; gunParam: GunKodu | null }) {
  const bugun = useBugun();
  const bugununGunu = bugun ? gununRutini(bugun).gun : null;
  const [secilen, setSecilen] = useState<GunKodu | null>(gunParam);
  const gun = secilen ?? bugununGunu ?? "A";
  const r = veri.rutinler.find((x) => x.gun === gun)!;
  const p = useProgress();
  const defter = useDefter();
  const secim = useTeknikSecimi();
  const kural = veri.kural ?? VARSAYILAN_KURAL;
  const tarih = bugun ?? "2026-12-01";
  const teknikId = gununTeknigi(secim, tarih);
  const gv = gorevler(gunler(p, defter).get(tarih), kural, teknikId ? [teknikId] : [], tarih);
  const k = kurallar(kural, tarih);

  return (
    <div className="space-y-12">
      <GunSeridi gv={gv} k={k} rutin={r} />

      <section id="isinma" className="scroll-mt-24 space-y-5" aria-labelledby="isinma-baslik">
        <AdimBasligi no={1} id="isinma-baslik" baslik="Isınma" sure={`${k.isinmaDk}–15 dk`} tamam={gv[0].tamam}>
          Üç rutin günlere göre döner; istersen başka birini seç. Zamanlayıcı tab çalarken işler, süre dolunca sıradaki blok açılır.
        </AdimBasligi>
        <div className="card flex flex-wrap items-center gap-3 p-3 sm:p-4" role="tablist" aria-label="Rutin">
          {veri.rutinler.map((x) => (
            <button
              key={x.gun}
              type="button"
              role="tab"
              aria-selected={x.gun === gun}
              onClick={() => setSecilen(x.gun)}
              data-rutin-gun={x.gun}
              className={`flex min-w-[11rem] flex-1 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${x.gun === gun ? "border-accent bg-accent text-accent-ink" : "border-ink/10 bg-ink/[0.04] hover:bg-ink/[0.08]"}`}
            >
              <span className="font-[family-name:var(--font-display)] text-3xl font-semibold leading-none">{x.gun}</span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{x.ad}</span>
                <span className={`block text-xs ${x.gun === gun ? "opacity-85" : "text-muted"}`}>
                  {x.bloklar.length} blok · {formatDk(x.dakika)}
                  {x.gun === bugununGunu ? " · bugün" : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
        {/* Rutin değişince oynatıcı ve sayaç sıfırlanır */}
        <RutinOynatici key={r.gun} rutin={r} bugunMu={r.gun === bugununGunu} />
      </section>

      <TeknikAdimi veri={veri} teknikId={teknikId} gorev={gv[1]} k={k} bugun={bugun} />

      <SarkiAdimi gorev={gv[2]} k={k} bugun={bugun} />
    </div>
  );
}

/** Üstteki üç adım: bugünkü durum ve adımlara atlama */
function GunSeridi({ gv, k, rutin }: { gv: Gorev[]; k: ReturnType<typeof kurallar>; rutin: RutinVerisi["rutinler"][number] }) {
  const adimlar = [
    { no: 1, ad: "Isınma", alt: `Rutin ${rutin.gun} · ${rutin.ad}`, sure: `${k.isinmaDk}–15 dk`, href: "#isinma" },
    { no: 2, ad: gv[1].ad, alt: gv[1].ad === "Teknik" ? "Bugünkü tekniği seç" : "Teknik Egzersizler'de", sure: `${k.teknikDk} dk`, href: "#teknik" },
    { no: 3, ad: "Şarkı ve parça", alt: "Kalan sürede", sure: `≥ ${k.sarkiDk} dk`, href: "#sarki" },
  ];
  return (
    <nav aria-label="Bugünkü çalışma" className="card p-4 sm:p-5" data-gun-seridi>
      <p className="text-[13px] font-semibold text-muted">Bugünkü çalışma · yaklaşık {k.isinmaDk + 5 + k.teknikDk + 10} dakika</p>
      <ol className="mt-3 grid gap-3 md:grid-cols-3">
        {adimlar.map((a, i) => {
          const g = gv[i];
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

const formatDk = (dk: number) => `${String(dk).replace(".", ",")} dk`;

function RutinOynatici({ rutin, bugunMu }: { rutin: RutinVerisi["rutinler"][number]; bugunMu: boolean }) {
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
    <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]" aria-label="Rutin oynatıcı" data-rutin-oynatici>
      <div className="min-w-0 space-y-4">
        <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-muted">
              Rutin {rutin.gun}
              {bugunMu ? " · bugün sırada" : ""} · Blok {idx + 1}/{rutin.bloklar.length} · {blok.tur}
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
          <div className="flex w-full max-w-[20rem] shrink-0 flex-col gap-2" role="group" aria-label="Rutin zamanlayıcı">
            <div className="flex items-baseline justify-between text-sm tabular-nums">
              <span className="text-2xl font-semibold" data-blok-kalan>
                {formatClock(kalan)}
              </span>
              <span className="text-muted">
                Rutin {formatClock(Math.round(gecenToplam))} / {formatClock(rutinToplam)}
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
                {acik ? <Pause size={15} /> : <Play size={15} />} {acik ? "Rutini duraklat" : bitti ? "Rutini yeniden çal" : "Rutini başlat"}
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
        {bitti && (
          <p className="card border-ok/40 p-4 text-sm font-semibold text-ok" role="status">
            <Check size={16} className="mr-1 inline" aria-hidden /> Rutin {rutin.gun} bitti. Sıradaki adım: 20 dakika seçtiğin teknik (aşağıda).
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
      </div>

      <ol className="card h-fit space-y-1 p-3" aria-label="Bloklar">
        {rutin.bloklar.map((b, i) => (
          <li key={b.ders}>
            <button
              type="button"
              onClick={() => git(i, acik)}
              aria-current={i === idx ? "step" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${i === idx ? "bg-accent text-accent-ink" : "hover:bg-ink/[0.06]"}`}
            >
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i === idx ? "bg-black/20" : i < idx ? "bg-ok text-ok-ink" : "bg-ink/10"}`}>
                {i < idx ? <Check size={12} strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{b.tur}</span>
                <span className={`block truncate text-xs ${i === idx ? "opacity-85" : "text-muted"}`}>{b.baslik}</span>
              </span>
              <span className={`shrink-0 text-right text-xs tabular-nums ${i === idx ? "opacity-85" : "text-muted"}`}>
                {formatDk(b.dakika)}
                <span className="block">{b.bpm} BPM</span>
              </span>
            </button>
          </li>
        ))}
        <li className="px-3 pt-2 text-xs text-muted">
          Toplam {formatDk(rutin.dakika)} · {rutin.aciklama}
        </li>
      </ol>
    </section>
  );
}

/** Teknik adımının dersleri: tekrar (son çalışılan), yeni (sıradaki), uygulama (bölüm sınavı ya da sonraki ders) */
function teknikDersleri(dersler: TeknikDersi[], p: ReturnType<typeof useProgress>) {
  const calisma = dersler.filter((d) => !d.sinav);
  if (!calisma.length) return null;
  const tamam = (d: TeknikDersi) => !!p.exercises[d.key]?.completed;
  const ilkEksik = calisma.findIndex((d) => !tamam(d));
  const yeni = ilkEksik < 0 ? calisma[calisma.length - 1] : calisma[ilkEksik];
  // Tekrar: en son çalışılan ders; o da sıradaki dersse (ya da hiç yoksa) bir önceki ders
  const son = [...calisma].filter((d) => p.exercises[d.key]?.lastPracticedAt).sort((a, b) => p.exercises[b.key].lastPracticedAt.localeCompare(p.exercises[a.key].lastPracticedAt))[0];
  const tekrar = son && son.key !== yeni.key ? son : (calisma[calisma.indexOf(yeni) - 1] ?? null);
  const sinav = dersler.find((d) => d.sinav && d.bolum === yeni.bolum);
  const uygulama = sinav ?? calisma[calisma.indexOf(yeni) + 1] ?? null;
  return { tekrar, yeni, odak: yeni, uygulama, bitti: calisma.filter(tamam).length, toplam: calisma.length };
}

/** 2 · Teknik: öğrencinin kendi "Çalıştığım teknikler" listesi, o günün tekniği ve 20 dakikalık plan; her blok Teknik
 *  Egzersizler'deki derse götürür. Uygulama teknik önermez: liste boşsa önce liste kurulur. */
function TeknikAdimi({ veri, teknikId, gorev, k, bugun }: { veri: RutinVerisi; teknikId: TeknikId | null; gorev: Gorev; k: ReturnType<typeof kurallar>; bugun: string | null }) {
  const p = useProgress();
  const listem = useTeknikListem();
  const [duzenle, setDuzenle] = useState(false);
  const t = teknikId ? veri.teknikler.find((x) => x.id === teknikId) ?? null : null;
  const d = t ? teknikDersleri(t.dersler, p) : null;
  const ders = { tekrar: d?.tekrar, yeni: d?.yeni, odak: d?.odak, uygulama: d?.uygulama };
  const baslar = TEKNIK_PLANI.map((_, i) => TEKNIK_PLANI.slice(0, i).reduce((n, a) => n + a.dakika, 0));
  const benim = veri.teknikler.filter((x) => listem.includes(x.id));
  const acik = duzenle || !benim.length;
  const degistir = (id: TeknikId) => {
    const yeni = listem.includes(id) ? listem.filter((x) => x !== id) : [...listem, id];
    teknikListemYaz(yeni);
    // Listeden çıkan teknik bugünün tekniğiyse bugünkü seçim kalkar
    if (bugun && id === teknikId && !yeni.includes(id)) teknikSec(bugun, null);
  };
  const cip = (on: boolean) => `rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${on ? "border-accent bg-accent text-accent-ink" : "border-ink/10 bg-ink/[0.05] hover:bg-ink/10"}`;
  return (
    <section id="teknik" className="scroll-mt-24 space-y-5" aria-labelledby="teknik-baslik" data-teknik-adimi>
      <AdimBasligi no={2} id="teknik-baslik" baslik={t ? `Teknik: ${t.ad}` : "Teknik"} sure={`${k.teknikDk} dk`} tamam={gorev.tamam}>
        Çalıştığın teknikleri sen seçersin; her gün bu listeden birini işaretle, seçimin ertesi gün de kalır. Yirmi dakika dört kısa
        bloğa bölünür ve her blok seni Teknik Egzersizler&apos;deki derse götürür. Süre o kursun derslerinde, tab çalarken ölçülür.
      </AdimBasligi>

      <div className="card p-4 sm:p-5" data-teknik-listem>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[13px] font-semibold text-muted">{acik ? "Çalışacağın teknikleri seç (istediğin kadar)" : "Çalıştığım teknikler · bugün hangisi?"}</p>
          {benim.length > 0 && (
            <button type="button" onClick={() => setDuzenle(!duzenle)} className="text-sm font-semibold text-[color:var(--link)] hover:underline" data-liste-duzenle>
              {duzenle ? "Bitti" : "Listeyi düzenle"}
            </button>
          )}
        </div>
        {acik ? (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Çalıştığım teknikler">
            {veri.teknikler.map((x) => {
              const on = listem.includes(x.id);
              return (
                <button key={x.id} type="button" aria-pressed={on} onClick={() => degistir(x.id)} className={cip(on)} data-liste-teknik={x.id}>
                  {on ? <Check size={13} strokeWidth={3} className="mr-1 inline" aria-hidden /> : <Plus size={13} className="mr-1 inline" aria-hidden />}
                  {x.ad}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Bugünkü teknik">
            {benim.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === teknikId} disabled={!bugun} onClick={() => bugun && teknikSec(bugun, x.id)} className={cip(x.id === teknikId)} data-teknik={x.id}>
                {x.ad}
              </button>
            ))}
          </div>
        )}
      </div>

      {!t ? (
        <p className="card p-5 text-sm text-muted" role="status">
          {benim.length ? "Yukarıdaki listenden bugünkü tekniği seç; 20 dakikalık plan burada açılır." : "Önce çalışacağın teknikleri seç, sonra bugünkü tekniği işaretle."}
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ol className="card divide-y divide-ink/[0.08] p-2" aria-label="20 dakikalık plan">
            {TEKNIK_PLANI.map((a, i) => {
              const x = ders[a.id];
              return (
                <li key={a.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3 sm:flex-nowrap sm:p-4" data-plan={a.id}>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/[0.08] text-sm font-semibold">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold">{a.ad}</span>
                      <span className="text-sm tabular-nums text-muted">
                        {a.dakika} dk · {baslar[i]}–{baslar[i] + a.dakika}. dk
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-muted">{a.nasil}</p>
                    {x ? (
                      <p className="mt-1.5 text-sm">
                        <span className="text-muted">{x.sinav ? "Sınav" : `Ders ${x.kod}`} · </span>
                        <Link href={x.href} className="font-semibold text-[color:var(--link)] hover:underline">
                          {x.ad}
                        </Link>
                      </p>
                    ) : (
                      <p className="mt-1.5 text-sm text-muted">{a.id === "tekrar" ? "İlk gün: tekrar yok, bu süreyi yeni derse ekle." : "Kursun son dersi: kursun tamamını baştan sona çal."}</p>
                    )}
                  </div>
                  {x && (
                    <Link href={x.href} className="btn-secondary h-9 shrink-0 px-4 text-sm" aria-label={`${a.ad}: ${x.ad} dersini aç`}>
                      Aç <ChevronRight size={14} aria-hidden />
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>

          <aside className="card flex h-fit flex-col gap-4 p-5" aria-label="Teknik ilerlemesi">
            <div>
              <p className="text-[13px] font-semibold text-muted">Bugün {t.ad}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {Math.min(gorev.deger, gorev.hedef)}
                <span className="text-lg text-muted"> / {gorev.hedef} dk</span>
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden>
                <div className={`h-full rounded-full ${gorev.tamam ? "bg-ok" : "bar-fill"}`} style={{ width: `${Math.min(100, (gorev.deger / gorev.hedef) * 100)}%` }} />
              </div>
            </div>
            {d?.yeni && (
              <Link href={d.yeni.href} className="btn-primary h-11 px-5 text-[15px]" data-teknik-basla>
                <Play size={15} aria-hidden /> Teknik Egzersizler&apos;de başla
              </Link>
            )}
            <p className="text-sm text-muted">
              Sıradaki ders: <span className="font-semibold text-text">{d?.yeni.ad}</span>
              {d ? ` · bu teknikte ${d.bitti}/${d.toplam} ders tamam` : ""}
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <Link href={t.href} className="metin-bag">
                Kursun tamamı
              </Link>
              <Link href="/elektro" className="metin-bag">
                Bütün teknikler
              </Link>
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}

/** 3 · Şarkı ve parça: Songsterr'de ara ve aç, şarkıyı "Çalıştığım şarkılar"a ekle; Songsterr'de çalınan süre elle girilir
 *  (uygulama dışında ölçülemez) ve günün Şarkı görevine sayılır (oyun.ts › gunler: defterin elle süresi). */
function SarkiAdimi({ gorev, k, bugun }: { gorev: Gorev; k: ReturnType<typeof kurallar>; bugun: string | null }) {
  const defter = useDefter();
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
      <AdimBasligi no={3} id="sarki-baslik" baslik="Şarkı ve parça" sure="kalan süre" tamam={gorev.tamam}>
        Isınma ve teknikten sonra kalan sürede şarkı çalış. Şarkıyı Songsterr&apos;de ara, aç ve buraya ekle. Songsterr&apos;de çalıştığın süreyi
        düğmelerle yaz; bir şarkıda en az {k.sarkiDk} dakika görevi tamamlar.
      </AdimBasligi>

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

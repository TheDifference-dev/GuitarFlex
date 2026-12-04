"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, CheckCircle2, Pause, Play } from "lucide-react";
import TabPlayer, { type DevamKomutu, type OynaticiDurumu, type TabSource } from "./TabPlayer";
import Metronome from "./Metronome";
import { formatClock } from "./CourseView";
import { addPracticeTime, temizCalisKaydet, TEMIZ_HEDEF, useProgress } from "@/lib/progress";
import { defterIsle, defterOku, dersKaydi, kayitGitari, sureEkle, type Ek, type Kayit } from "@/lib/defter";
import DefterSeridi from "./defter/DefterSeridi";
import type { LessonKind, LessonPart, Stave } from "@/content/types";
import QuickStudy from "./turler/QuickStudy";
import Transkripsiyon from "./turler/Transkripsiyon";
import Kompozisyon from "./turler/Kompozisyon";

type Props = {
  progressKey: string;
  bpm: number;
  minutes: number;
  tex?: string;
  /** Tarayıcıdan erişilebilir tab dosyası adresi */
  tabUrl?: string;
  /** Tabsız okuma adımı: metin sayfada gösterilir, burada sadece sayaç kalır */
  reading?: boolean;
  /** Oynatıcının görünümü (ders alanı `stave`): "score" porte okuma, tab gizli */
  stave?: Stave;
  /** Ders türü (İP6d): quickstudy, transkripsiyon ve kompozisyon kendi çalışma ekranını açar; diğerleri tab oynatıcı */
  kind?: LessonKind;
  readBars?: [number, number];
  improvBars?: [number, number];
  chords?: string[];
  title?: string;
  /** Çalışmanın kısımları (A / A′ / B / C): oynatıcıda kısım düğmeleri */
  parts?: LessonPart[];
  /** Dersin ton ipucundan seçilen gitar sesi (General MIDI programı) */
  guitarProgram?: number;
  /** Ders başlığı (sunucuda çizilir): yanında küçük sayaç durur */
  baslik?: ReactNode;
  /** Başlıkla oynatıcı arasındaki içerik (okuma dersinin metni) */
  children?: ReactNode;
  /** Çalışma Defteri kaydı: kurs adı ve ders adresi (verilmezse defter şeridi gösterilmez) */
  defter?: { kurs: string; href: string };
  /** Tempo seçimi (ders alanı `bpmRange`, ör. [40, 150]): oynatıcıda tempo bu aralıkta kalır */
  bpmAraligi?: [number, number];
  /** Sınav kademeleri (ders alanı `examTiers` + `examTierNames`): oynatıcının üstünde kademe düğmeleri */
  kademeler?: { ad: string; bpm: number }[];
};

const SAVE_EVERY = 5;

/** Ders ekranı: tab oynatıcı + hedef süre sayacı. Çalma süresi otomatik kaydedilir. */
export default function LessonPractice({ progressKey, bpm, minutes, tex, tabUrl, reading, stave, kind, readBars, improvBars, chords, title, parts, guitarProgram, baslik, children, defter, bpmAraligi, kademeler }: Props) {
  const progress = useProgress();
  const saved = progress.exercises[progressKey];
  const target = minutes * 60;

  const [running, setRunning] = useState(false);
  const [pending, setPending] = useState(0);
  const [currentBpm, setCurrentBpm] = useState(bpm);
  const [texFromFile, setTexFromFile] = useState<string | null>(null);
  const pendingRef = useRef(0);
  const bpmRef = useRef(bpm);

  // Çalışma Defteri: yalnız oynatıcı gerçekten çalarken geçen saniyeler (aynı sayaçtan; elle başlatılan sayaç
  // ilerleme kaydına yazılır ama deftere yazılmaz). Ders süresi ilerleme kaydına zaten yazıldığı için defter onu
  // ikinci kez görev sayacına eklemez.
  const bilgi = useMemo(() => (defter ? dersKaydi(progressKey, title ?? progressKey, defter.kurs, defter.href) : null), [defter, progressKey, title]);
  const bilgiRef = useRef(bilgi);
  const calarRef = useRef(false);
  /** Son yazımdan beri çalındı mı: çalınmadan (sayfayı açıp kapatınca) kaldığın yer değişmesin */
  const caldiRef = useRef(false);
  const defterBekleyen = useRef(0);
  const durumRef = useRef<OynaticiDurumu | null>(null);
  const [canliKisim, setCanliKisim] = useState<string | null>(null);
  const [devam, setDevam] = useState<DevamKomutu | undefined>(undefined);
  /** Oynatıcının durumundan deftere yazılacak son konum: kısım (seçili, yoksa ölçünün düştüğü kısım), ölçü, hız */
  const defterEki = useCallback((): Ek => {
    const d = durumRef.current;
    if (!d) return {};
    const kisim = d.kisim ?? parts?.find((p) => d.olcu + 1 >= p.bars[0] && d.olcu + 1 <= p.bars[1])?.name ?? null;
    return { kisim, konum: d.olcu + 1, hiz: d.hiz, tempo: d.bpm, aralik: d.aralik };
  }, [parts]);
  const defterYaz = useCallback(() => {
    const b = bilgiRef.current;
    if (!b) return;
    const sn = defterBekleyen.current;
    defterBekleyen.current = 0;
    if (!sn && !caldiRef.current) return;
    caldiRef.current = calarRef.current;
    const ek = defterEki();
    defterIsle((v) => sureEkle(v, b, sn, { ...ek, gitar: kayitGitari(v, v.kayitlar[b.id]) }));
  }, [defterEki]);
  const onDurum = useCallback(
    (d: OynaticiDurumu) => {
      durumRef.current = d;
      const k = d.kisim ?? null;
      setCanliKisim((x) => (x === k ? x : k));
    },
    [],
  );
  /** Bu açılışta tab çalındı mı: "Temiz çaldım" onayı ancak çaldıktan sonra açılır */
  const [calindi, setCalindi] = useState(false);
  const calmaDegisti = useCallback((p: boolean) => {
    calarRef.current = p;
    if (p) {
      caldiRef.current = true;
      setCalindi(true);
    }
    setRunning(p);
  }, []);
  /** Kaldığın yerden devam: kısım döngüsü (varsa), ölçü ve hız oynatıcıya taşınır */
  const devamEt = useCallback((k: Kayit) => {
    setDevam((x) => ({ n: (x?.n ?? 0) + 1, olcu: k.konum ? k.konum - 1 : undefined, aralik: k.aralik, hiz: k.hiz }));
    document.querySelector("[data-kontrol-cubugu]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  /** Sınav kademesi: oynatıcının hızı kademenin BPM'ine (tab temposu `bpm`) taşınır */
  const kademeSec = useCallback((k: { bpm: number }) => setDevam((x) => ({ n: (x?.n ?? 0) + 1, hiz: (k.bpm * 100) / bpm })), [bpm]);
  const kisimSec = useCallback(
    (ad: string | null) => {
      const p = parts?.find((x) => x.name === ad);
      setDevam((x) => ({ n: (x?.n ?? 0) + 1, aralik: p ? [p.bars[0] - 1, p.bars[1] - 1] : null, olcu: p ? undefined : 0 }));
    },
    [parts],
  );
  // Defterdeki "Devam et" bağlantısı (#devam): sayfa açılınca kaldığın yere git. Bağlantısız açılışta da dersin son hızı
  // ve döngüsü geri gelir (her ders kendi hızını ve döngüsünü hatırlar; ölçü baştan başlar).
  useEffect(() => {
    if (!bilgi) return;
    const devamla = window.location.hash === "#devam";
    const id = requestAnimationFrame(() => {
      const k = defterOku().kayitlar[bilgi.id];
      if (!k) return;
      if (devamla && k.konum) devamEt(k);
      else if ((k.hiz && k.hiz !== 100) || k.aralik) setDevam((x) => ({ n: (x?.n ?? 0) + 1, hiz: k.hiz, aralik: k.aralik }));
    });
    return () => cancelAnimationFrame(id);
  }, [bilgi, devamEt]);

  const isTexFile = !!tabUrl && /\.a?tex$/i.test(decodeURIComponent(tabUrl));
  useEffect(() => {
    if (!tabUrl || !isTexFile) return;
    let cancelled = false;
    fetch(tabUrl)
      .then((r) => r.text())
      .then((t) => !cancelled && setTexFromFile(t));
    return () => {
      cancelled = true;
    };
  }, [tabUrl, isTexFile]);

  const source = useMemo<TabSource | null>(() => {
    if (tex) return { kind: "tex", tex };
    if (tabUrl && !isTexFile) return { kind: "url", url: tabUrl };
    if (texFromFile) return { kind: "tex", tex: texFromFile };
    return null;
  }, [tex, tabUrl, isTexFile, texFromFile]);

  /** Tablı derste (düz oynatıcı) süre dersi tamamlamaz: hedef tempoda üç temiz çalış tamamlar */
  const temizleTamamlaRef = useRef(false);
  // Biriken süreyi kaydeder. Ref üzerinden çağrılır ki efektler her render'da yeniden kurulmasın.
  const flushRef = useRef(() => {});
  useEffect(() => {
    bpmRef.current = currentBpm;
    bilgiRef.current = bilgi;
    flushRef.current = () => {
      if (pendingRef.current > 0) {
        addPracticeTime(progressKey, pendingRef.current, bpmRef.current, target, !temizleTamamlaRef.current);
        pendingRef.current = 0;
        setPending(0);
      }
      // Defter: aynı anda, aynı sayaçtan (çalarken geçen kısmı); duraklayınca 0 sn ile son konum yazılır
      if (defterBekleyen.current > 0 || caldiRef.current) defterYaz();
    };
  });

  useEffect(() => {
    if (!running) {
      flushRef.current();
      return;
    }
    const id = window.setInterval(() => {
      pendingRef.current += 1;
      if (calarRef.current) defterBekleyen.current += 1;
      setPending(pendingRef.current);
      if (pendingRef.current >= SAVE_EVERY) flushRef.current();
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Sayfadan çıkarken, yenilerken ya da pencere kapanırken kalan süreyi kaydet
  useEffect(() => {
    const onHide = () => flushRef.current();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      flushRef.current();
    };
  }, []);

  /** Özel çalışma ekranı (Quick Study, transkripsiyon, kompozisyon) yoksa düz tab oynatıcı: kısım ve "devam et" onda */
  const ozelEkran = (kind === "quickstudy" && !!tex && !!chords?.length && !!readBars && !!improvBars) || (kind === "transkripsiyon" && !!tex) || (kind === "kompozisyon" && !!tex && !!chords?.length);
  const duzOynatici = !!source && !ozelEkran;
  useEffect(() => {
    temizleTamamlaRef.current = duzOynatici;
  }, [duzOynatici]);
  /** Hedef tempo: sınavda en düşük kademe, diğer derslerde dersin temposu */
  const hedefBpm = kademeler?.length ? Math.min(...kademeler.map((k) => k.bpm)) : bpm;

  const practiced = (saved?.totalSeconds ?? 0) + pending;
  const shown = Math.min(practiced, target);
  const completed = !!saved?.completed || (!duzOynatici && practiced >= target);

  return (
    <div className="space-y-4">
      {/* Başlık ve sayaç tek satırda: oynatıcı ekranın üstüne yakın başlasın */}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div className="min-w-0 flex-1">{baslik}</div>
        <div className={`flex w-full max-w-[23rem] shrink-0 items-center gap-3 rounded-full border bg-[var(--panel)] py-1.5 pl-1.5 pr-4 ${completed ? "border-ok/40" : "border-ink/[0.06]"}`} role="group" aria-label="Çalışma sayacı">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="btn-secondary h-8 w-8 shrink-0 !px-0"
            title={source ? "Sayaç, tab çalarken kendiliğinden çalışır. Tıkla: elle başlat / durdur" : "Sayacı başlat / durdur"}
            aria-label={running ? "Sayacı durdur" : "Sayacı başlat"}
            aria-pressed={running}
          >
            {running ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
              <span className="font-semibold">
                {formatClock(shown)} / {formatClock(target)} dk
              </span>
              <span className="truncate text-muted">Toplam {formatClock(practiced)}</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
              <div className={`h-full rounded-full transition-all ${completed ? "bg-ok" : "bar-fill"}`} style={{ width: `${(shown / target) * 100}%` }} />
            </div>
          </div>
          {completed && (
            <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-ok" title={duzOynatici ? "Ders tamamlandı: hedef tempoda temiz çaldın" : "Ders tamamlandı"}>
              <CheckCircle2 size={16} aria-hidden /> Tamam
            </span>
          )}
        </div>
      </div>

      {bilgi && (
        <DefterSeridi
          bilgi={bilgi}
          kisimlar={(parts?.length ?? 0) > 1 ? parts!.map((p) => p.name) : undefined}
          canliKisim={canliKisim}
          onKisimSec={duzOynatici && (parts?.length ?? 0) > 1 ? kisimSec : undefined}
          onDevam={duzOynatici ? devamEt : undefined}
        />
      )}

      {children}

      {duzOynatici && !!kademeler?.length && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sınav kademesi">
          <span className="text-sm font-semibold text-muted">Kademeni seç:</span>
          {kademeler.map((k) => (
            <button
              key={k.ad}
              type="button"
              onClick={() => kademeSec(k)}
              aria-pressed={currentBpm === k.bpm}
              data-sinav-kademesi={k.bpm}
              className={`rounded-full border px-3 py-1 text-sm font-semibold tabular-nums transition ${currentBpm === k.bpm ? "border-accent bg-accent text-accent-ink" : "border-ink/10 bg-ink/[0.04] hover:bg-ink/10"}`}
            >
              {k.ad} <span className="font-medium opacity-80">{k.bpm} BPM</span>
            </button>
          ))}
        </div>
      )}

      {kind === "quickstudy" && tex && chords?.length && readBars && improvBars ? (
        <QuickStudy tex={tex} chords={chords} readBars={readBars} improvBars={improvBars} onPlayingChange={calmaDegisti} />
      ) : kind === "transkripsiyon" && tex ? (
        <Transkripsiyon tex={tex} onPlayingChange={calmaDegisti} />
      ) : kind === "kompozisyon" && tex && chords?.length ? (
        <Kompozisyon tex={tex} chords={chords} bpm={bpm} title={title ?? "Kompozisyon"} progressKey={progressKey} onPlayingChange={calmaDegisti} />
      ) : source ? (
        <TabPlayer
          source={source}
          compact
          stave={stave}
          parts={parts}
          guitarProgram={guitarProgram}
          onBpmChange={setCurrentBpm}
          onPlayingChange={calmaDegisti}
          onDurum={onDurum}
          devam={devam}
          bpmAraligi={bpmAraligi}
          bpmSecenekleri={kademeler}
        />
      ) : reading ? null : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="rounded-3xl border border-dashed border-line p-6 text-sm text-muted">
            Bu dersin tabı henüz eklenmedi. Metronomla çalışıp sayacı elle başlatabilirsin.
          </div>
          <Metronome />
        </div>
      )}

      {duzOynatici && <TemizCalis progressKey={progressKey} bpm={currentBpm} hedefBpm={hedefBpm} calindi={calindi} />}
    </div>
  );
}

/** Temiz çalışın dört ölçütü (öğretmen değerlendirmesinin kendi kendine yapılan hali) */
const OLCUTLER = [
  { id: "temiz", ad: "Temizlik", alt: "vızıltı, boğuk ya da kaçan nota yok" },
  { id: "zaman", ad: "Zamanlama", alt: "metronomla tam yerinde, hızlanma yok" },
  { id: "ton", ad: "Ton", alt: "notalar eşit, çalınmayan teller susturulmuş" },
  {
    id: "dinamik",
    ad: "Dinamik",
    alt: "vurgular ve ses yüksekliği yazıldığı gibi",
  },
] as const;

/**
 * Temiz çalış: dört ölçütü karşılayan bir baştan sona çalıştan sonra öğrenci onaylar. Kayıt oynatıcının gerçek temposuyla
 * yapılır; hedef tempoda TEMIZ_HEDEF temiz çalış dersi tamamlar (süre dolması değil). Hedefin altındaki temiz çalışlar en
 * iyi temiz tempoyu yükseltir: tempo adım adım artırılır (ör. 5 BPM).
 */
function TemizCalis({ progressKey, bpm, hedefBpm, calindi }: { progressKey: string; bpm: number; hedefBpm: number; calindi: boolean }) {
  const p = useProgress();
  const e = p.exercises[progressKey];
  const [isaret, setIsaret] = useState<Record<string, boolean>>({});
  const [mesaj, setMesaj] = useState<string | null>(null);
  const hepsi = OLCUTLER.every((o) => isaret[o.id]);
  const temiz = Math.min(TEMIZ_HEDEF, e?.temiz ?? 0);
  const kaydet = () => {
    const s = temizCalisKaydet(progressKey, bpm, hedefBpm);
    setIsaret({});
    setMesaj(
      s.hedefte
        ? s.tamam && s.temiz === TEMIZ_HEDEF
          ? `Ders tamamlandı: hedef tempoda ${TEMIZ_HEDEF} temiz çalış.`
          : `Kaydedildi: hedef tempoda ${Math.min(s.temiz, TEMIZ_HEDEF)}/${TEMIZ_HEDEF} temiz çalış.`
        : `Kaydedildi: ${bpm} BPM'de temiz. Hedef ${hedefBpm} BPM; tempoyu 5 BPM artırıp tekrar dene.`,
    );
  };
  return (
    <section className="card space-y-3 p-4 sm:p-5" aria-labelledby={`temiz-${progressKey}`} data-temiz-calis>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`temiz-${progressKey}`} className="font-semibold">
          Temiz çalış
        </h2>
        <p className="text-sm tabular-nums text-muted">
          Hedef {hedefBpm} BPM · en iyi temiz tempo {e?.temizBpm ? `${e.temizBpm} BPM` : "yok"} ·{" "}
          <span className={temiz >= TEMIZ_HEDEF ? "font-semibold text-ok" : "font-semibold text-text"}>
            {temiz}/{TEMIZ_HEDEF}
          </span>
        </p>
      </div>
      <p className="text-sm text-muted">
        Ders, hedef tempoda {TEMIZ_HEDEF} kez temiz çalınca tamamlanır; süre yalnız çalışma kaydıdır. Yavaş başla, her temiz çalıştan sonra tempoyu biraz artır. Baştan sona çaldıktan sonra dört ölçütü
        dürüstçe işaretle.
      </p>
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Temiz çalış ölçütleri">
        {OLCUTLER.map((o) => (
          <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-ink/10 bg-ink/[0.03] px-3 py-2 transition hover:bg-ink/[0.06]">
            <input type="checkbox" className="size-5 shrink-0" checked={!!isaret[o.id]} onChange={(ev) => setIsaret((x) => ({ ...x, [o.id]: ev.target.checked }))} />
            <span className="min-w-0 text-sm">
              <span className="font-semibold">{o.ad}</span> <span className="text-muted">· {o.alt}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={kaydet} disabled={!hepsi || !calindi} className="btn-primary h-11 px-5 text-sm" data-temiz-kaydet>
          <Check size={16} aria-hidden /> Temiz çaldım · {bpm} BPM
        </button>
        <p className="text-xs text-muted" role="status">
          {mesaj ??
            (!calindi
              ? "Önce tabı çal; onay, çaldığın tempoyla kaydedilir."
              : !hepsi
                ? "Dört ölçütün hepsi işaretli olmalı."
                : bpm < hedefBpm
                  ? `Bu tempo hedefin altında (${hedefBpm} BPM): en iyi temiz tempon güncellenir.`
                  : "Hazır: hedef tempodasın.")}
        </p>
      </div>
    </section>
  );
}

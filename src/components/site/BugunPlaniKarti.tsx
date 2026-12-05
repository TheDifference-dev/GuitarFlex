"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { Check, ChevronRight, Ear, Flame, Guitar, Music, Play } from "lucide-react";
import { gununIsinmasi, teknik } from "@/content/rutin";
import { SEVIYE } from "@/content/seviyeler";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import SeviyeSecici from "@/components/rutin/SeviyeSecici";
import { gununEsligi, siradakiAdim, useBugunPlani } from "@/lib/bugun-plani";
import type { BugunEsligi, BugunYolu } from "@/lib/bugun-veri";
import { useDefter } from "@/lib/defter";
import { useIsinmaSecimi } from "@/lib/isinma-secimi";
import { gorevler, gunler, kurallar, type GorevKurali } from "@/lib/oyun";
import { today, useProgress } from "@/lib/progress";
import type { YolSirasi } from "@/lib/seviye";
import { kursSimgesi, yerSimgesi } from "@/lib/simge";
import { yolDersiAdresi } from "@/lib/yolum";

const hic = () => () => {};
const VARSAYILAN_KURAL: GorevKurali = { egzersizDk: 35, kalkanGun: 7, kalkanMaks: 10, oyMaks: 10 };

/**
 * Ana sayfanın ilk kartı (04.12.2026, Arda: "uygulamayı açınca ne çalışacağım diye kafam karışmasın"): bugünkü plan dört
 * satırda, her satırda tam olarak ne çalışılacağı yazar (günün ısınmaları, Seviye Yolu'nda sıradaki ders, yollardaki sıradaki
 * adımlar, günün eşliği). Tek büyük düğme Bugün'ü açar; seviye seçilmemişse önce seviye sorulur.
 */
export default function BugunPlaniKarti({
  yolSirasi,
  yollar,
  eslikler,
  kural,
  devam,
}: {
  yolSirasi: YolSirasi;
  yollar: BugunYolu[];
  eslikler: BugunEsligi[];
  kural: GorevKurali | null;
  /** Kaldığın ders ("kendi seçimim" modunda Teknik satırı onu açar) */
  devam: { href: string; ad: string } | null;
}) {
  const bugun = useSyncExternalStore(hic, today, () => null);
  const p = useProgress();
  const defter = useDefter();
  const plan = useBugunPlani(yolSirasi, bugun);
  const secim = useIsinmaSecimi(bugun);
  if (!bugun) return <div className="min-h-[22rem]" aria-hidden />;
  if (plan.yolum.mod === "yol" && !plan.yolum.seviye) return <SeviyeSecici sira={yolSirasi} kucuk />;

  const kural2 = kural ?? VARSAYILAN_KURAL;
  const k = kurallar(kural2, bugun);
  const gv = gorevler(gunler(p, defter).get(bugun), kural2, plan.teknikler, bugun);
  const isinma = gununIsinmasi(bugun, plan.teknikler, secim.oteleme, secim.elle).map((b) => b.tur);
  const ders = plan.sira?.dersler[0];
  const adimlar = yollar
    .map((y) => ({ y, a: siradakiAdim(y.adimlar, (kod) => !!p.steps[`${y.slug}/${kod}`]?.passed, plan.yolum.seviye) }))
    .filter((x) => !!x.a);
  const eslik = gununEsligi(eslikler, bugun);
  const teoriBugun = p.teori[bugun] ?? 0;
  const seviye = plan.sira?.seviye ?? plan.yolum.seviye;

  return (
    <div className="card overflow-hidden" data-bugun-plani>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-ink/[0.08] px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-muted">
            Bugünkü planın · yaklaşık 45 dakika{seviye ? ` · ${seviye} ${SEVIYE[seviye].ad}` : ""}
          </p>
          <h2 className="mt-0.5 text-[clamp(1.35rem,1.1rem+0.8vw,1.75rem)] font-semibold leading-tight">Gitarı al, sırayla çal.</h2>
        </div>
        <Link href="/rutin" className="btn-primary h-12 px-6 text-[17px]" data-plana-basla>
          <Play size={18} aria-hidden /> Başla
        </Link>
      </div>
      <ol className="divide-y divide-ink/[0.08]">
        <Satir no={1} tamam={gv[0].tamam} ikon={<Flame size={18} aria-hidden />} baslik="Isınma" sure={`${k.isinmaDk} dk`} href="/rutin#isinma">
          {isinma.join(" · ")}
        </Satir>
        <Satir
          no={2}
          tamam={gv[1].tamam}
          ikon={ders ? <UygulamaSimgesi simge={kursSimgesi(yolDersiAdresi(ders).kurs)} boyut={24} /> : <Guitar size={18} aria-hidden />}
          baslik="Teknik"
          sure={`${k.teknikDk} dk`}
          href={ders ? yolDersiAdresi(ders).href : (devam?.href ?? "/rutin#teknik")}
          eylem={ders || devam ? "Derse git" : undefined}
        >
          {ders ? (
            <>
              <span className="font-semibold text-text">{ders.a}</span> · {yolSirasi.kurslar[yolDersiAdresi(ders).kurs]} {ders.c}
              {plan.sira && plan.sira.dersler.length > 1 ? ` · sonra ${plan.sira.dersler.length - 1} ders daha` : ""}
            </>
          ) : devam ? (
            <>
              Kaldığın ders: <span className="font-semibold text-text">{devam.ad}</span>
            </>
          ) : plan.teknikler.length ? (
            <>
              Seçtiğin teknikler: <span className="font-semibold text-text">{plan.teknikler.map((t) => teknik(t)?.ad ?? t).join(" · ")}</span>
            </>
          ) : (
            "Bugün'de tekniklerini seç"
          )}
        </Satir>
        <Satir no={3} tamam={teoriBugun >= 2} ikon={<Ear size={18} aria-hidden />} baslik="Kulak, ritim ve sap" sure="5 dk" href="/rutin#kulak">
          {adimlar.length ? adimlar.map(({ y, a }) => `${y.ad.split(" ")[0]}: ${a!.ad}`).join(" · ") : "Yolların bütün adımları tamam"}
        </Satir>
        <Satir no={4} tamam={gv[2].tamam} ikon={<Music size={18} aria-hidden />} baslik="Şarkı ve doğaçlama" sure={`≥ ${k.sarkiDk} dk`} href="/rutin#sarki">
          {eslik ? `Kendi şarkın ya da günün eşliği: ${eslik.ad} (${eslik.ton}, ${eslik.bpm} BPM)` : "Kendi şarkın"}
        </Satir>
      </ol>
      <p className="flex flex-wrap items-center justify-between gap-2 bg-ink/[0.03] px-5 py-3 text-sm text-muted sm:px-6">
        <span>
          <UygulamaSimgesi simge={yerSimgesi("seviye")} boyut={24} className="mr-1.5 inline-block align-[-6px]" />
          Dersler Seviye Yolu sırasıyla gelir; bir ders süresi dolunca tamamlanır.
        </span>
        <Link href={seviye ? `/seviye/${seviye}` : "/seviye"} className="font-semibold text-[color:var(--link)] hover:underline">
          Yolun tamamı ›
        </Link>
      </p>
    </div>
  );
}

function Satir({ no, tamam, ikon, baslik, sure, href, eylem, children }: { no: number; tamam: boolean; ikon: ReactNode; baslik: string; sure: string; href: string; eylem?: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 px-5 py-3.5 transition hover:bg-ink/[0.04] sm:gap-4 sm:px-6" data-plan-satiri={no}>
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${tamam ? "bg-ok text-ok-ink" : "bg-ink/[0.08]"}`}>
          {tamam ? <Check size={15} strokeWidth={3} aria-label="tamam" /> : no}
        </span>
        <span className="hidden w-8 shrink-0 justify-center text-muted sm:flex">{ikon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="font-semibold">{baslik}</span>
            <span className="text-xs font-semibold tabular-nums text-muted">{sure}</span>
          </span>
          <span className="block truncate text-sm text-muted">{children}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[color:var(--link)]">
          <span className="hidden sm:inline">{eylem ?? ""}</span>
          <ChevronRight size={18} className="transition group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

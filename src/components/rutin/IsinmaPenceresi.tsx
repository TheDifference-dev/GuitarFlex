"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BookOpen, Check, RotateCcw, X } from "lucide-react";
import { ISINMA_GRUBU_ADI, ISINMA_SIRASI, type TeknikId } from "@/content/rutin";
import { ELLE_BLOK, elleSecimiBirak, isinmaSec } from "@/lib/isinma-secimi";
import type { IsinmaVerisi, RutinBlokVerisi, RutinVerisi } from "./RutinSayfasi";

/**
 * Bütün ısınmalar penceresi (05.12.2026, Arda: "tüm ısınma adımlarımı ayrı bir pencerede görebileceğim ve ilk 3 seçeneğini
 * tüm adımlardan seçebileceğim bir tuş olsun"). Üstte günün dört bloğu: ilk üçü seçilebilir (önce blok, sonra listeden
 * ısınma), dördüncüsü müzikal kapanış ve kendiliğinden gelir. Altta Isınma Kütüphanesi'nin 26 ısınması bölüm bölüm; her
 * satır ısınmayı seçili bloğa koyar, yanındaki düğme dersini açar. Esc ya da "Tamam" kapatır.
 */
export default function IsinmaPenceresi({
  tarih,
  isinmalar,
  bloklar,
  elle,
  teknikler,
  onKapat,
}: {
  tarih: string;
  isinmalar: IsinmaVerisi[];
  bloklar: RutinBlokVerisi[];
  elle: (string | null)[];
  teknikler: RutinVerisi["teknikler"];
  onKapat: () => void;
}) {
  const [yuva, setYuva] = useState(0);
  const kutu = useRef<HTMLDivElement>(null);
  const ad = (id: TeknikId) => teknikler.find((t) => t.id === id)?.ad ?? id;

  // Açılınca odak pencereye, kapanınca açan düğmeye döner
  useEffect(() => {
    const once = document.activeElement as HTMLElement | null;
    kutu.current?.querySelector<HTMLElement>("[data-yuva][aria-pressed='true']")?.focus();
    return () => once?.focus();
  }, []);

  // Esc kapatır; Tab pencerenin içinde döner
  const tus = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onKapat();
      return;
    }
    if (e.key !== "Tab" || !kutu.current) return;
    const l = [...kutu.current.querySelectorAll<HTMLElement>("button, a[href]")].filter((x) => !x.hasAttribute("disabled"));
    if (!l.length) return;
    const [ilk, son] = [l[0], l[l.length - 1]];
    if (e.shiftKey && document.activeElement === ilk) {
      e.preventDefault();
      son.focus();
    } else if (!e.shiftKey && document.activeElement === son) {
      e.preventDefault();
      ilk.focus();
    }
  };

  const sec = (ders: string) => {
    isinmaSec(tarih, yuva, ders);
    setYuva((y) => Math.min(ELLE_BLOK - 1, y + 1));
  };
  const blokNo = (ders: string) => bloklar.findIndex((b) => b.ders === ders);
  const elleVar = elle.some((x) => !!x);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 pt-[5vh] backdrop-blur-[6px] sm:px-4" onMouseDown={(e) => e.target === e.currentTarget && onKapat()}>
      <div
        ref={kutu}
        role="dialog"
        aria-modal="true"
        aria-labelledby="isinma-pencere-baslik"
        onKeyDown={tus}
        className="card flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden shadow-[0_24px_80px_rgb(0_0_0/0.35)]"
        data-isinma-penceresi
      >
        <div className="flex items-start gap-3 border-b border-ink/[0.08] px-4 pb-3 pt-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id="isinma-pencere-baslik" className="text-xl font-semibold leading-tight">
              Bütün ısınmalar
            </h2>
            <p className="mt-1 text-sm text-muted">Önce bloğu seç, sonra listeden ısınmayı. 4. blok müzikal kapanış, kendiliğinden gelir.</p>
          </div>
          <button type="button" onClick={onKapat} className="btn-secondary size-10 shrink-0 !px-0" aria-label="Kapat" title="Kapat (Esc)">
            <X size={18} />
          </button>
        </div>

        {/* Günün dört bloğu: ilk üçü seçilebilir yuva */}
        <ol className="grid grid-cols-2 gap-2 border-b border-ink/[0.08] px-4 py-3 sm:px-6 lg:grid-cols-4" aria-label="Günün blokları">
          {bloklar.map((b, i) => {
            const elleMi = i < ELLE_BLOK && !!elle[i];
            const icerik = (
              <>
                <span className="block text-xs font-semibold text-muted">
                  {i + 1}. blok · {elleMi ? "seçtiğin" : i < ELLE_BLOK ? "öneri" : "kendiliğinden"}
                </span>
                <span className="block truncate text-[15px] font-semibold">{b.tur}</span>
                <span className="block truncate text-xs text-muted">{ISINMA_GRUBU_ADI[isinmalar.find((x) => x.ders === b.ders)?.grup ?? ISINMA_SIRASI[i]]}</span>
              </>
            );
            return (
              <li key={`${i}-${b.ders}`} className="relative min-w-0">
                {i < ELLE_BLOK ? (
                  <button
                    type="button"
                    data-yuva={i}
                    aria-pressed={yuva === i}
                    onClick={() => setYuva(i)}
                    className={`w-full rounded-xl border-2 px-3 py-2 text-left transition ${yuva === i ? "border-accent bg-accent/10" : "border-transparent bg-ink/[0.04] hover:bg-ink/[0.08]"}`}
                  >
                    {icerik}
                  </button>
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-ink/15 px-3 py-2">{icerik}</div>
                )}
                {elleMi && (
                  <button
                    type="button"
                    onClick={() => isinmaSec(tarih, i, null)}
                    className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
                    aria-label={`${i + 1}. bloğu öneriye döndür`}
                    title="Öneriye döndür"
                  >
                    <X size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ol>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6">
          {ISINMA_SIRASI.map((g, n) => (
            <section key={g} aria-labelledby={`isinma-bolum-${g}`}>
              <h3 id={`isinma-bolum-${g}`} className="text-[13px] font-semibold text-muted">
                {n + 1}. bölüm · {ISINMA_GRUBU_ADI[g]}
              </h3>
              <ul className="mt-1.5 grid gap-1.5 md:grid-cols-2">
                {isinmalar
                  .filter((x) => x.grup === g)
                  .map((x) => {
                    const no = blokNo(x.ders);
                    return (
                      <li key={x.ders} className="flex min-w-0 items-stretch gap-1.5">
                        <button
                          type="button"
                          onClick={() => sec(x.ders)}
                          className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left transition ${no >= 0 ? "bg-accent/15" : "bg-ink/[0.03] hover:bg-ink/[0.07]"}`}
                          aria-label={`${x.tur}: ${yuva + 1}. bloğa koy`}
                          data-isinma-sec={x.ders}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {x.tur} <span className="font-normal text-muted">· {x.baslik}</span>
                            </span>
                            <span className="block truncate text-xs text-muted">
                              {x.bpm} BPM · {x.teknikler.length ? x.teknikler.map(ad).join(", ") : "Genel"}
                              {x.agir ? " · ağır: el ısınınca" : ""}
                            </span>
                          </span>
                          {no >= 0 && (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[12px] font-semibold text-accent-ink">
                              <Check size={12} strokeWidth={3} aria-hidden /> {no + 1}. blok
                            </span>
                          )}
                        </button>
                        <Link href={x.href} className="btn-secondary w-11 shrink-0 !px-0" aria-label={`${x.tur} dersini aç`} title="Dersi aç">
                          <BookOpen size={16} />
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/[0.08] px-4 py-3 sm:px-6">
          <button type="button" onClick={() => elleSecimiBirak(tarih)} disabled={!elleVar} className="btn-secondary h-10 px-4 text-sm disabled:opacity-50">
            <RotateCcw size={14} aria-hidden /> Öneriye dön
          </button>
          <button type="button" onClick={onKapat} className="btn-primary h-10 px-6 text-sm">
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}

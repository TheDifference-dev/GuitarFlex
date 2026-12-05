"use client";

import type { ReactNode } from "react";
import { Check, Clock, Repeat, TriangleAlert, X } from "lucide-react";
import { PART_DURUMLARI, PART_DURUM_ADI, SARKI_KISIMLARI, TAMAMI, sonrakiPartDurumu, type ArsivBolumu, type PartDurum } from "@/lib/defter";

// Şarkı Arşivi ve Excel'den al penceresinin ortak parçaları: bölüm ve part renkleri, part çipi, renk açıklaması.

/** Bölüm renkleri (Defter filtreleriyle aynı): Öğreniyorum turuncu, Öğrendim yeşil, Arşiv mor */
export const BOLUM: Record<ArsivBolumu, { renk: string; alt: string; bos: string }> = {
  devam: { renk: "#ff9f0a", alt: "Şu an çalıştıkların", bos: "Çalışmaya başladığın şarkıyı buraya sürükle." },
  ogrendim: { renk: "#30d158", alt: "Bildiğin şarkılar", bos: "Çalabildiğin şarkıları buraya sürükle." },
  arsiv: { renk: "#bf5af2", alt: "Öğrenmek için kaydettiklerin (Çalışma listem)", bos: "İleride öğrenmek istediklerini buraya sürükle." },
};
/** Part renkleri (Excel'deki gibi) ve renk körlüğü için simge */
export const PART_RENGI: Record<PartDurum, { zemin: string; yazi: string; Simge: typeof Check }> = {
  biliyorum: { zemin: "#30d158", yazi: "#04230c", Simge: Check },
  calisiyorum: { zemin: "#ff9f0a", yazi: "#331a00", Simge: Repeat },
  sirada: { zemin: "#ffd60a", yazi: "#332b00", Simge: Clock },
  zor: { zemin: "#d70015", yazi: "#ffffff", Simge: TriangleAlert },
};

/** Part renklerinin anlamı */
export function Lejant() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted" data-arsiv-lejant>
      <span className="font-semibold text-text">Part renkleri</span>
      {PART_DURUMLARI.map((d) => {
        const r = PART_RENGI[d];
        return (
          <span key={d} className="inline-flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full" style={{ background: r.zemin, color: r.yazi }} aria-hidden>
              <r.Simge size={11} strokeWidth={3} />
            </span>
            {PART_DURUM_ADI[d]}
          </span>
        );
      })}
      <span>· Parta tıkla: rengi değişir</span>
    </div>
  );
}

export function PartCipi({ ad, durum, onDegis, kucuk }: { ad: string; durum: PartDurum; onDegis?: (d: PartDurum | null) => void; kucuk?: boolean }) {
  const r = PART_RENGI[durum];
  const sonraki = sonrakiPartDurumu(durum);
  const icerik: ReactNode = (
    <>
      <r.Simge size={11} strokeWidth={3} aria-hidden />
      {ad}
    </>
  );
  if (!onDegis)
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2 font-semibold ${kucuk ? "h-6 text-[11px]" : "h-7 text-xs"}`} style={{ background: r.zemin, color: r.yazi }} title={`${ad}: ${PART_DURUM_ADI[durum]}`}>
        {icerik}
      </span>
    );
  return (
    <span className="inline-flex h-7 items-center rounded-full" style={{ background: r.zemin, color: r.yazi }} data-part={ad} data-part-durum={durum}>
      <button
        type="button"
        onClick={() => onDegis(sonraki)}
        onKeyDown={(e) => {
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            onDegis(null);
          }
        }}
        className="flex h-full items-center gap-1 rounded-l-full pl-2.5 pr-1 text-xs font-semibold"
        aria-label={`${ad}: ${PART_DURUM_ADI[durum]}. Tıkla: ${PART_DURUM_ADI[sonraki]}`}
        title={`${PART_DURUM_ADI[durum]} · tıkla: ${PART_DURUM_ADI[sonraki]}`}
      >
        {icerik}
      </button>
      <button type="button" onClick={() => onDegis(null)} className="flex h-full w-6 items-center justify-center rounded-r-full opacity-70 hover:opacity-100" aria-label={`${ad} partını kaldır`} title="Partı kaldır">
        <X size={12} strokeWidth={2.5} />
      </button>
    </span>
  );
}

/** Ad tamamlama: bilinen part adları */
export function PartOnerileri() {
  return (
    <datalist id="arsiv-part-onerileri">
      {[...SARKI_KISIMLARI, "Solo", "Ritim", "Arpej", "Köprü", TAMAMI].map((x) => (
        <option key={x} value={x} />
      ))}
    </datalist>
  );
}

"use client";

import { LEVELS, SEVIYE } from "@/content/seviyeler";
import type { Level } from "@/content/types";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import { seviyeSimgesi } from "@/lib/simge";
import { useProgress } from "@/lib/progress";
import type { YolSirasi } from "@/lib/seviye";
import { seviyeIlerlemesi, yolumYaz } from "@/lib/yolum";

/** İlerlemeye göre önerilen seviye: tablı derslerinin %70'i bitmemiş ilk seviye (hiç ilerleme yoksa null) */
export function onerilenSeviye(sira: YolSirasi, p: ReturnType<typeof useProgress>): Level | null {
  const hic = LEVELS.every((l) => seviyeIlerlemesi(sira.seviye[l], p).bitti === 0);
  if (hic) return null;
  return LEVELS.find((l) => {
    const { bitti, toplam } = seviyeIlerlemesi(sira.seviye[l], p);
    return toplam > 0 && bitti / toplam < 0.7;
  }) ?? "L5";
}

/**
 * "Nereden başlıyorsun?": ilk açılışta bir kez sorulur (sonra Bugün › Teknik'ten değiştirilir). Seçilen seviye Bugün'ün Teknik
 * adımını besler: o seviyenin dersleri Seviye Yolu sırasıyla gelir. Kilit yok; alt seviyeler istenince açılır.
 */
export default function SeviyeSecici({ sira, kucuk = false }: { sira: YolSirasi; kucuk?: boolean }) {
  const p = useProgress();
  const oneri = onerilenSeviye(sira, p);
  return (
    <div className="card space-y-4 p-4 sm:p-5" data-seviye-secici>
      <div>
        <h3 className="text-[19px] font-semibold leading-tight">Nereden başlıyorsun?</h3>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Seviyeni bir kez seç; her gün o seviyenin dersleri sırayla gelir, ne çalışacağını düşünmezsin. Emin değilsen bir alt seviyeden başla: bildiğin dersler hızla
          biter. İstediğin zaman değiştirebilirsin.
        </p>
      </div>
      <ul className={`grid gap-2 ${kucuk ? "sm:grid-cols-2 lg:grid-cols-5" : "sm:grid-cols-2 xl:grid-cols-5"}`}>
        {LEVELS.map((l) => {
          const { bitti, toplam } = seviyeIlerlemesi(sira.seviye[l], p);
          return (
            <li key={l}>
              <button
                type="button"
                onClick={() => yolumYaz({ seviye: l, mod: "yol" })}
                className={`flex h-full w-full flex-col gap-2 rounded-2xl border p-3.5 text-left transition hover:bg-ink/[0.06] ${oneri === l ? "border-accent bg-accent/[0.06]" : "border-ink/10 bg-ink/[0.03]"}`}
                data-seviye-sec={l}
              >
                <span className="flex items-center gap-2.5">
                  <UygulamaSimgesi simge={seviyeSimgesi(l)} boyut={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold tabular-nums text-muted">{l}</span>
                    <span className="block truncate font-semibold leading-tight">{SEVIYE[l].ad}</span>
                  </span>
                  {oneri === l && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-ink">Önerilen</span>}
                </span>
                <span className="line-clamp-3 text-xs text-muted">{SEVIYE[l].tanim}</span>
                <span className="mt-auto text-xs tabular-nums text-muted">
                  {toplam} ders{bitti ? ` · ${bitti} tamam` : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { TEKNIK_PLANI, teknik } from "@/content/rutin";
import { gunler, gorevler, kurallar, type GorevKurali } from "@/lib/oyun";
import { today, useProgress } from "@/lib/progress";
import { useDefter } from "@/lib/defter";
import { gununTeknigi, useTeknikSecimi } from "@/lib/gunun-teknikleri";

const hic = () => () => {};

/**
 * Günlük Rutin'in teknik adımından gelinen ders sayfasında (?gunluk=teknik) üstteki ince şerit: bugünkü tekniğin
 * dakikası, 20 dakikalık planın blokları ve "Günlük plana dön". Ders bugünkü tekniğin kursunda değilse görünmez.
 */
export default function GunlukSerit({ kurs, kural }: { kurs: string; kural: GorevKurali | null }) {
  const bugun = useSyncExternalStore(hic, today, () => null);
  const p = useProgress();
  const defter = useDefter();
  const secim = useTeknikSecimi();
  if (!bugun || !kural) return null;
  const id = gununTeknigi(secim, bugun);
  if (!id) return null;
  const t = teknik(id);
  if (!t?.kurslar.includes(kurs)) return null;
  const g = gorevler(gunler(p, defter).get(bugun), kural, [id], bugun)[1];
  const k = kurallar(kural, bugun);
  const dk = Math.min(g.deger, g.hedef);
  // Plan bloklarından hangisindesin: geçen dakikaya göre
  const bloklar = TEKNIK_PLANI.map((a, i) => ({ ...a, bit: TEKNIK_PLANI.slice(0, i + 1).reduce((n, x) => n + x.dakika, 0) }));
  const simdi = bloklar.find((a) => dk < a.bit) ?? bloklar[bloklar.length - 1];
  return (
    <div className="card flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3" role="region" aria-label="Günlük çalışma" data-gunluk-serit>
      <Link href="/rutin#teknik" className="flex items-center gap-1.5 text-sm font-semibold text-[color:var(--link)] hover:underline">
        <ArrowLeft size={15} aria-hidden /> Günlük plana dön
      </Link>
      <p className="text-sm">
        <span className="font-semibold">2 · Teknik: {t.ad}</span>{" "}
        <span className="tabular-nums text-muted">
          {dk}/{k.teknikDk} dk
        </span>
      </p>
      <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Plan">
        {bloklar.map((a) => {
          const bitti = g.tamam || dk >= a.bit;
          const su = !g.tamam && a.id === simdi.id;
          return (
            <li key={a.id} className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${bitti ? "bg-ok/15 text-ok" : su ? "bg-accent text-accent-ink" : "bg-ink/[0.06] text-muted"}`} aria-current={su ? "step" : undefined}>
              {bitti && <Check size={11} strokeWidth={3} aria-hidden />}
              {a.ad} · {a.dakika} dk
            </li>
          );
        })}
      </ol>
      {g.tamam ? (
        <Link href="/rutin#sarki" className="ml-auto text-sm font-semibold text-ok hover:underline">
          Teknik tamam · sıradaki: şarkı ›
        </Link>
      ) : (
        <p className="ml-auto text-xs text-muted">{simdi.nasil}</p>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft } from "lucide-react";
import { teknik } from "@/content/rutin";
import { gunler, gorevler, type GorevKurali } from "@/lib/oyun";
import { today, useProgress } from "@/lib/progress";
import { useDefter } from "@/lib/defter";
import { gununTeknikleri, useTeknikSecimi } from "@/lib/gunun-teknikleri";

const hic = () => () => {};

/**
 * Günlük Rutin'in teknik adımından gelinen ders sayfasında (?gunluk=teknik) üstteki ince şerit: bu teknikte bugün çalışılan
 * dakika, seçilen tekniklerin toplamı (hedef 20 dk) ve "Günlük plana dön". Ders bugünkü tekniklerden birinin kursunda
 * değilse görünmez.
 */
export default function GunlukSerit({ kurs, kural }: { kurs: string; kural: GorevKurali | null }) {
  const bugun = useSyncExternalStore(hic, today, () => null);
  const p = useProgress();
  const defter = useDefter();
  const secim = useTeknikSecimi();
  if (!bugun || !kural) return null;
  const secili = gununTeknikleri(secim, bugun);
  const t = secili.map((id) => teknik(id)).find((x) => x?.kurslar.includes(kurs));
  if (!t) return null;
  const gun = gunler(p, defter).get(bugun);
  const g = gorevler(gun, kural, secili, bugun)[1];
  const buTeknik = Math.floor(t.kurslar.reduce((n, c) => n + (gun?.kurs[c] ?? 0), 0) / 60);
  return (
    <div className="card flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3" role="region" aria-label="Günlük çalışma" data-gunluk-serit>
      <Link href="/rutin#teknik" className="flex items-center gap-1.5 text-sm font-semibold text-[color:var(--link)] hover:underline">
        <ArrowLeft size={15} aria-hidden /> Günlük plana dön
      </Link>
      <p className="text-sm">
        <span className="font-semibold">{t.ad}</span> <span className="tabular-nums text-muted">bugün {buTeknik} dk</span>
      </p>
      <p className="flex min-w-48 flex-1 items-center gap-2 text-sm tabular-nums">
        <span className="text-muted">Teknik toplamı</span>
        <span className="h-1.5 max-w-60 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
          <span className={`block h-full rounded-full ${g.tamam ? "bg-ok" : "bar-fill"}`} style={{ width: `${Math.min(100, (g.deger / g.hedef) * 100)}%` }} />
        </span>
        <span className="font-semibold">
          {Math.min(g.deger, g.hedef)}/{g.hedef} dk
        </span>
      </p>
      {g.tamam && (
        <Link href="/rutin#sarki" className="text-sm font-semibold text-ok hover:underline">
          Teknik tamam · sıradaki: şarkı ›
        </Link>
      )}
    </div>
  );
}

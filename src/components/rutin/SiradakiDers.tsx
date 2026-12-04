"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import { useProgress } from "@/lib/progress";
import type { YolSirasi } from "@/lib/seviye";
import { kursSimgesi } from "@/lib/simge";
import { siradakiDersler, useYolum, yolDersiAdresi } from "@/lib/yolum";

let onbellek: Promise<YolSirasi | null> | null = null;
const sirayiAl = () =>
  (onbellek ??= fetch("/api/yol-sirasi")
    .then((r) => (r.ok ? (r.json() as Promise<YolSirasi>) : Promise.reject(new Error(String(r.status)))))
    .catch(() => {
      // Alınamazsa bir sonraki denemede yeniden istenir
      onbellek = null;
      return null;
    }));

/**
 * Ders sayfasında, ders tamamlanınca (04.12.2026, Arda: "ne çalışacağım diye kafam karışmasın"): Seviye Yolu modunda
 * sıradaki dersin adı ve tek düğme. Öğrenci ders bitince Bugün'e dönüp aramaz; sıradaki ders bir tıkta açılır.
 * "Kendi seçimim" modunda ya da seviye seçilmemişse görünmez.
 */
export default function SiradakiDers({ dersKey }: { dersKey: string }) {
  const yolum = useYolum();
  const p = useProgress();
  const bitti = !!p.exercises[dersKey]?.completed;
  const etkin = yolum.mod === "yol" && !!yolum.seviye && bitti;
  const [sira, setSira] = useState<YolSirasi | null>(null);
  useEffect(() => {
    if (!etkin || sira) return;
    let iptal = false;
    sirayiAl().then((s) => {
      if (!iptal && s) setSira(s);
    });
    return () => {
      iptal = true;
    };
  }, [etkin, sira]);
  if (!etkin || !sira || !yolum.seviye) return null;

  const s = siradakiDersler(sira.seviye, yolum.seviye, p, 1);
  const d = s.dersler[0];
  const adres = d ? yolDersiAdresi(d) : null;
  return (
    <div className="card flex flex-col gap-3 border-ok/40 px-4 py-3 sm:flex-row sm:items-center sm:gap-4" role="status" data-siradaki-ders>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <CheckCircle2 size={22} className="shrink-0 text-ok" aria-hidden />
        {d && adres ? (
          <>
            <span className="hidden shrink-0 sm:block">
              <UygulamaSimgesi simge={kursSimgesi(adres.kurs)} boyut={32} />
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="block text-muted">
                Bu ders tamam. Seviye Yolu&apos;nda sıradaki{s.seviye !== yolum.seviye ? ` (${yolum.seviye} bitti, ${s.seviye})` : ""}:
              </span>
              <span className="block sm:truncate">
                <span className="font-semibold text-text">{d.a}</span>
                <span className="text-muted">
                  {" "}
                  · {sira.kurslar[adres.kurs] ?? adres.kurs} {d.c}
                </span>
              </span>
            </p>
          </>
        ) : (
          <p className="min-w-0 flex-1 text-sm font-semibold text-ok">Bu ders tamam. Seviye Yolu&apos;nun bütün tablı dersleri bitti.</p>
        )}
      </div>
      {adres && (
        <div className="flex shrink-0 items-center justify-end gap-4">
          <Link href="/rutin#teknik" className="text-sm font-semibold text-[color:var(--link)] hover:underline">
            Bugün&apos;e dön
          </Link>
          <Link href={adres.href} className="btn-primary h-10 shrink-0 px-5 text-sm" data-siradaki-ac>
            Sıradaki ders <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

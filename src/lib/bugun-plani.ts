"use client";

import { useEffect, useMemo } from "react";
import { kursTeknigi, type TeknikId } from "@/content/rutin";
import { LEVELS } from "@/content/seviyeler";
import type { Level } from "@/content/types";
import type { BugunEsligi, BugunYolu } from "./bugun-veri";
import { gununTeknikleri, teknikleriYaz, useTeknikSecimi } from "./gunun-teknikleri";
import { useProgress } from "./progress";
import type { YolDersi, YolSirasi } from "./seviye";
import { siradakiDersler, useYolum, yolDersiAdresi, type Yolum } from "./yolum";

/** Bugün › Teknik'te gösterilen sıradaki ders sayısı (dersler kısa; 15 dakikaya üç dört ders sığar) */
export const SIRA_UZUNLUGU = 4;

export type BugunPlani = {
  yolum: Yolum;
  /** Günün teknikleri (günlük Teknik görevi bunların kurslarındaki süreyi sayar) */
  teknikler: TeknikId[];
  /** Seviye Yolu modunda sıradaki dersler ve geldikleri seviye; seviye seçilmemişse ya da "kendi" modunda null */
  sira: { seviye: Level; dersler: YolDersi[] } | null;
};

/**
 * Bugünün planı (Bugün sayfası ve ana sayfa aynı kaynaktan): Seviye Yolu modunda Teknik adımı yolun sıradaki dersleridir;
 * bu derslerin teknikleri günün tekniklerine eklenir (çıkarılmaz: gün içinde ders bitip sıra başka kursa geçince önceki
 * dakikalar sayılmaya devam etsin). "Kendi" modunda öğrencinin seçtiği teknikler geçerlidir.
 */
export function useBugunPlani(yolSirasi: YolSirasi | null, bugun: string | null): BugunPlani {
  const yolum = useYolum();
  const secim = useTeknikSecimi();
  const p = useProgress();
  const tarih = bugun ?? "2026-12-01";
  const sira = useMemo(
    () => (yolum.mod === "yol" && yolum.seviye && yolSirasi ? siradakiDersler(yolSirasi.seviye, yolum.seviye, p, SIRA_UZUNLUGU) : null),
    [yolum.mod, yolum.seviye, yolSirasi, p],
  );
  const yolTeknikleri = useMemo(
    () => [...new Set((sira?.dersler ?? []).map((d) => kursTeknigi(yolDersiAdresi(d).kurs)).filter((t): t is TeknikId => !!t))],
    [sira],
  );
  const bugunku = secim[tarih];
  const teknikler = sira ? [...new Set([...(bugunku ?? []), ...yolTeknikleri])] : gununTeknikleri(secim, tarih);
  const eksik = !!sira && !!bugun && yolTeknikleri.some((t) => !(bugunku ?? []).includes(t));
  useEffect(() => {
    if (eksik && bugun) teknikleriYaz(bugun, [...new Set([...(bugunku ?? []), ...yolTeknikleri])]);
  }, [eksik, bugun, bugunku, yolTeknikleri]);
  return { yolum, teknikler, sira };
}

/** Basit tarih özeti: aynı gün hep aynı eşliği seçmek için */
const gunSayisi = (t: string) => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Günün eşliği: tarihe göre, her gün başka */
export function gununEsligi(eslikler: BugunEsligi[], bugun: string | null): BugunEsligi | null {
  return bugun && eslikler.length ? eslikler[gunSayisi(bugun) % eslikler.length] : null;
}

/** Yolun sıradaki adımı: öğrencinin seviyesinden (ya da üstünden) geçilmemiş ilk ana adım; seviye yoksa yolun başından */
export function siradakiAdim(adimlar: BugunYolu["adimlar"], gecti: (kod: string) => boolean, seviye: Level | null) {
  const alt = seviye ? LEVELS.slice(0, LEVELS.indexOf(seviye)) : [];
  return adimlar.find((a) => !gecti(a.kod) && !(a.seviye && alt.includes(a.seviye))) ?? adimlar.find((a) => !gecti(a.kod));
}

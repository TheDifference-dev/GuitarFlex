"use client";

import { useSyncExternalStore } from "react";
import { eskiGununTeknikleri, teknik, type TeknikId } from "@/content/rutin";
import { ESKI_KURAL_BITIS } from "@/lib/oyun";

// Günün teknikleri (günlük hedefin "Teknik" görevi): öğrencinin o gün seçtiği teknikler, istediği kadar (30.11.2026; uygulama
// teknik önermez). Seçim gün gün saklanır (geçmiş günlerin görevleri ve seri seçildiği gibi hesaplansın); en çok 120 gün
// tutulur. localStorage anahtarı "gf-gunun-teknikleri". O gün seçim yoksa en son seçim geçerlidir (aynı teknikler ertesi gün
// de sürer); hiç seçim yoksa teknik yoktur. Eski kural günleri (ESKI_KURAL_BITIS'e kadar, "üç teknikten ikisi") kendi üç
// tekniğiyle hesaplanır.

const KEY = "gf-gunun-teknikleri";
type Kayit = Record<string, TeknikId[]>;
const BOS: Kayit = {};

let cache: Kayit | null = null;
const listeners = new Set<() => void>();

function read(): Kayit {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    cache = v && typeof v === "object" && !Array.isArray(v) ? (v as Kayit) : BOS;
  } catch {
    cache = BOS;
  }
  return cache;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTeknikSecimi(): Kayit {
  return useSyncExternalStore(subscribe, read, () => BOS);
}

const gecerli = (xs: TeknikId[] | undefined) => [...new Set(xs ?? [])].filter((x) => teknik(x));

/** O günün teknikleri: o günün seçimi; yoksa en son seçim; eski kural günlerinde o günün üç tekniği */
export function gununTeknikleri(secim: Kayit, tarih: string): TeknikId[] {
  if (tarih <= ESKI_KURAL_BITIS) {
    const s = gecerli(secim[tarih]);
    return s.length === 3 ? s : eskiGununTeknikleri(tarih);
  }
  if (secim[tarih]) return gecerli(secim[tarih]);
  const once = Object.keys(secim).filter((g) => g < tarih && g > ESKI_KURAL_BITIS).sort().reverse();
  for (const g of once) {
    const x = gecerli(secim[g]);
    if (x.length) return x;
  }
  return [];
}

/** Bugünün tekniklerini yazar (boş liste: bugün teknik yok) */
export function teknikleriYaz(tarih: string, liste: TeknikId[]) {
  const next: Kayit = { ...read(), [tarih]: gecerli(liste) };
  const gunler = Object.keys(next).sort();
  for (const g of gunler.slice(0, Math.max(0, gunler.length - 120))) delete next[g];
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kaydedilemezse oturum boyunca bellekte kalır.
  }
  listeners.forEach((l) => l());
}

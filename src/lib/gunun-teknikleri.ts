"use client";

import { useSyncExternalStore } from "react";
import { gununRutini, teknik, type TeknikId } from "@/content/rutin";
import { ESKI_KURAL_BITIS } from "@/lib/oyun";

// Günün tekniği (günlük hedefin "Teknik" görevi, 29.11.2026'dan beri tek teknik, 20 dk). Seçim gün gün saklanır (geçmiş
// günlerin görevleri ve seri seçildiği gibi hesaplansın); en çok 120 gün tutulur. localStorage anahtarı "gf-gunun-teknikleri".
// O gün seçim yoksa en son seçilen teknik geçerlidir (öğrenci aynı tekniği günlerce çalışır); hiç seçim yoksa teknik yoktur
// (uygulama teknik önermez). Eski kural günleri (ESKI_KURAL_BITIS'e kadar, "üç teknikten ikisi") kendi üç tekniğiyle hesaplanır.
// "Çalıştığım teknikler" listesi (öğrencinin kendi seçtiği teknikler; günlük seçim bu listeden yapılır): anahtar "gf-teknik-listem".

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

const gecerli = (xs: TeknikId[] | undefined) => (xs ?? []).filter((x) => teknik(x));

/** O günün teknikleri: yeni kuralda tek eleman; eski kural günlerinde o günün üç tekniği */
export function gununTeknikleri(secim: Kayit, tarih: string): TeknikId[] {
  if (tarih <= ESKI_KURAL_BITIS) {
    const s = gecerli(secim[tarih]);
    return s.length === 3 ? s : [...gununRutini(tarih).eskiTeknikler];
  }
  const s = gecerli(secim[tarih]);
  if (s.length === 1) return s;
  // O gün seçim yok: en son seçilen tek teknik (bugünden önceki en yakın gün); hiç yoksa teknik yok (öneri yapılmaz)
  const once = Object.keys(secim).filter((g) => g < tarih && g > ESKI_KURAL_BITIS).sort().reverse();
  for (const g of once) {
    const x = gecerli(secim[g]);
    if (x.length === 1) return x;
  }
  return [];
}

/** O günün tekniği (yeni kural); hiç seçilmediyse null */
export const gununTeknigi = (secim: Kayit, tarih: string): TeknikId | null => gununTeknikleri(secim, tarih)[0] ?? null;

/** Bugünün tekniğini yazar; `null` bugünkü seçimi kaldırır (önceki günün seçimi geçerli olur, o da yoksa teknik yok) */
export function teknikSec(tarih: string, id: TeknikId | null) {
  const once = read();
  const next: Kayit = { ...once };
  if (id) next[tarih] = [id];
  else delete next[tarih];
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

// ── Çalıştığım teknikler (öğrencinin listesi) ───────────────────────────────
const LISTE_KEY = "gf-teknik-listem";
const BOS_LISTE: TeknikId[] = [];
let listeCache: TeknikId[] | null = null;
const listeDinleyiciler = new Set<() => void>();

function listeOku(): TeknikId[] {
  if (listeCache) return listeCache;
  try {
    const v = JSON.parse(window.localStorage.getItem(LISTE_KEY) ?? "[]") as unknown;
    listeCache = Array.isArray(v) ? (v as TeknikId[]).filter((x) => teknik(x)) : BOS_LISTE;
  } catch {
    listeCache = BOS_LISTE;
  }
  return listeCache;
}
function listeAbone(l: () => void) {
  listeDinleyiciler.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LISTE_KEY) {
      listeCache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeDinleyiciler.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}
export function useTeknikListem(): TeknikId[] {
  return useSyncExternalStore(listeAbone, listeOku, () => BOS_LISTE);
}
/** Listeyi yazar (sıra korunur) */
export function teknikListemYaz(liste: TeknikId[]) {
  listeCache = [...new Set(liste)].filter((x) => teknik(x));
  try {
    window.localStorage.setItem(LISTE_KEY, JSON.stringify(listeCache));
  } catch {
    // Kaydedilemezse oturum boyunca bellekte kalır.
  }
  listeDinleyiciler.forEach((l) => l());
}

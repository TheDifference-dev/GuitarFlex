"use client";

import { useSyncExternalStore } from "react";
import { LEVELS, isLevel } from "@/content/seviyeler";
import type { Level } from "@/content/types";
import type { Progress } from "./progress";
import type { YolDersi } from "./seviye";

// Yolum (04.12.2026, Arda: "uygulamayı açınca ya da gitarı elime alınca ne çalışacağım diye kafam karışmasın"): öğrencinin
// seviyesi ve Bugün'ün Teknik adımının kaynağı. "yol" (varsayılan): Seviye Yolu sırasındaki sıradaki dersler, seçim yok.
// "kendi": eskisi gibi teknikleri kendin seçersin. localStorage anahtarı "gf-yolum"; seviye ilk açılışta bir kez sorulur.

export type YolModu = "yol" | "kendi";
export type Yolum = { seviye: Level | null; mod: YolModu };

const KEY = "gf-yolum";
const BOS: Yolum = { seviye: null, mod: "yol" };

let cache: Yolum | null = null;
const listeners = new Set<() => void>();

function read(): Yolum {
  if (cache) return cache;
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<Yolum> | null;
    cache = { seviye: v?.seviye && isLevel(v.seviye) ? v.seviye : null, mod: v?.mod === "kendi" ? "kendi" : "yol" };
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

export function useYolum(): Yolum {
  return useSyncExternalStore(subscribe, read, () => BOS);
}

export function yolumYaz(degisiklik: Partial<Yolum>) {
  const next = { ...read(), ...degisiklik };
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kaydedilemezse oturum boyunca bellekte kalır.
  }
  listeners.forEach((l) => l());
}

/** Bir seviyenin tablı derslerinden kaçı tamam */
export function seviyeIlerlemesi(liste: YolDersi[], p: Progress): { bitti: number; toplam: number } {
  return { bitti: liste.filter((d) => p.exercises[d.k]?.completed).length, toplam: liste.length };
}

/**
 * Sıradaki dersler: seçilen seviyede, yolun sırasıyla bitmemiş ilk `n` ders. Seviye bittiyse bir üst seviyeden devam eder.
 * Dönen `seviye`, derslerin geldiği seviyedir (seçilenden yüksekse öğrenciye "seviye atla" önerilir).
 */
export function siradakiDersler(sira: Record<Level, YolDersi[]>, seviye: Level, p: Progress, n: number): { seviye: Level; dersler: YolDersi[] } {
  for (const lv of LEVELS.slice(LEVELS.indexOf(seviye))) {
    const kalan = sira[lv].filter((d) => !p.exercises[d.k]?.completed);
    if (kalan.length) return { seviye: lv, dersler: kalan.slice(0, n) };
  }
  return { seviye, dersler: [] };
}

/** Dersin kursu ve adresi ("kurs/ders" anahtarından); ders sayfasında günlük Teknik şeridi görünsün diye ?gunluk=teknik */
export function yolDersiAdresi(d: YolDersi): { kurs: string; href: string } {
  const i = d.k.indexOf("/");
  const kurs = d.k.slice(0, i);
  const id = d.k.slice(i + 1);
  return { kurs, href: `/calis/${kurs}/${encodeURIComponent(id)}?gunluk=teknik` };
}

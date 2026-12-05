"use client";

import { useSyncExternalStore } from "react";

// Günün ısınmasında öğrencinin seçimi (05.12.2026, Arda: "tüm ısınma adımlarımı ayrı bir pencerede görebileceğim ve ilk 3
// seçeneğini tüm adımlardan seçebileceğim bir tuş olsun"): "Başka öner"e kaç kez basıldığı (öteleme) ve 1–3. bloklara elle
// seçilen ısınmalar. Yalnız o gün geçerli; ertesi gün öneri baştan gelir. Bugün sayfası ve ana sayfadaki plan kartı aynı
// seçimi okur. localStorage anahtarı "gf-isinma-secimi".

const KEY = "gf-isinma-secimi";
/** Elle seçilebilen blok sayısı (4. blok müzikal kapanış, kendiliğinden gelir) */
export const ELLE_BLOK = 3;
export type IsinmaSecimi = { tarih: string; oteleme: number; elle: (string | null)[] };
const BOS: IsinmaSecimi = { tarih: "", oteleme: 0, elle: [] };

let cache: IsinmaSecimi | null = null;
const listeners = new Set<() => void>();

function read(): IsinmaSecimi {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as Partial<IsinmaSecimi>) : null;
    cache =
      v && typeof v.tarih === "string"
        ? {
            tarih: v.tarih,
            oteleme: Number.isInteger(v.oteleme) && v.oteleme! >= 0 ? v.oteleme! : 0,
            elle: Array.isArray(v.elle) ? v.elle.slice(0, ELLE_BLOK).map((x) => (typeof x === "string" ? x : null)) : [],
          }
        : BOS;
  } catch {
    cache = BOS;
  }
  return cache;
}

function yaz(v: IsinmaSecimi) {
  cache = v;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // Depolama kapalıysa seçim yalnız bu sayfa açıkken geçerli
  }
  listeners.forEach((l) => l());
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

/** O günün seçimi (başka günün kaydı yok sayılır) */
export function useIsinmaSecimi(tarih: string | null): IsinmaSecimi {
  const v = useSyncExternalStore(subscribe, read, () => BOS);
  return tarih && v.tarih === tarih ? v : BOS;
}

const gunun = (tarih: string): IsinmaSecimi => {
  const v = read();
  return v.tarih === tarih ? v : { tarih, oteleme: 0, elle: [] };
};

/** "Başka öner": her bölümde sıradaki ısınma; elle seçimler temizlenir */
export function baskaOner(tarih: string) {
  yaz({ tarih, oteleme: gunun(tarih).oteleme + 1, elle: [] });
}

/** Bloğa (0–2) ısınma koy; aynı ısınma başka bloktaysa oradan kalkar. `ders` null ise blok öneriye döner. */
export function isinmaSec(tarih: string, blok: number, ders: string | null) {
  const v = gunun(tarih);
  const elle = Array.from({ length: ELLE_BLOK }, (_, i) => (v.elle[i] && v.elle[i] !== ders ? v.elle[i] : null));
  elle[blok] = ders;
  yaz({ ...v, elle });
}

/** Elle seçimlerin hepsini bırak: bloklar yine öneriden gelir */
export function elleSecimiBirak(tarih: string) {
  yaz({ ...gunun(tarih), elle: [] });
}

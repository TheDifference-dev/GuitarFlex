"use client";

import { useSyncExternalStore } from "react";
import { YOL_GOC_SURUM, yolKoduGoc } from "./yol-goc";

// Şimdilik ilerleme tarayıcıda (localStorage) tutulur. Üyelik sistemi eklendiğinde
// aynı şekil Supabase tablosuna taşınacak.

export type ExerciseProgress = {
  completed: boolean;
  bestBpm: number;
  totalSeconds: number;
  lastPracticedAt: string;
  /** En yüksek temiz tempo: dört ölçütü (temizlik, zamanlama, ton, dinamik) karşılayan çalışın gerçek temposu */
  temizBpm?: number;
  /** Hedef tempoda (ya da üstünde) temiz çalış sayısı; TEMIZ_HEDEF'e ulaşınca tablı ders tamamlanır */
  temiz?: number;
};

/** Tablı dersin tamamlanması için hedef tempoda gereken temiz çalış sayısı (04.12.2026) */
export const TEMIZ_HEDEF = 3;

export type Session = {
  /** YYYY-MM-DD (yerel saat) */
  date: string;
  exerciseId: string;
  seconds: number;
  bpm: number;
  /** Oturumun başladığı saat (0–23); gece/sabah başarımları için */
  saat?: number;
};

/** Teori yollarındaki (Ritim, Klavye, Kulak) bir adımın en iyi sonucu */
export type StepProgress = { best: number; passed: boolean; attempts: number; at: string };

export type Progress = {
  exercises: Record<string, ExerciseProgress>;
  sessions: Session[];
  quizBest: Record<string, number>;
  /** "<yol>/<kod>" → adım sonucu (ör. "klavye/2.3") */
  steps: Record<string, StepProgress>;
  /** Gün (YYYY-MM-DD) → o gün geçilen teori adımı sayısı (günlük "Teori" görevi ve seri için) */
  teori: Record<string, number>;
  /** Uygulanan teori yolu kod göçünün sürümü (yol-goc.ts); yoksa 0 */
  yolGoc?: number;
};

const KEY = "muzik.progress.v1";
const EMPTY: Progress = { exercises: {}, sessions: [], quizBest: {}, steps: {}, teori: {}, yolGoc: YOL_GOC_SURUM };

let cache: Progress | null = null;
const listeners = new Set<() => void>();

function read(): Progress {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const kayit = raw ? (JSON.parse(raw) as Progress) : null;
    cache = kayit ? goc({ ...EMPTY, ...kayit, yolGoc: kayit.yolGoc ?? 0 }) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

/** Açılışta bir kez: eski teori yolu adım kodlarını yenilerine taşır (K18 Ek bölümler) ve kaydeder */
function goc(p: Progress): Progress {
  if ((p.yolGoc ?? 0) >= YOL_GOC_SURUM) return p;
  const next = { ...p, steps: yolKoduGoc(p.steps ?? {}, p.yolGoc ?? 0), yolGoc: YOL_GOC_SURUM };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kaydedilemezse bir sonraki açılışta yeniden denenir; bellekteki kopya zaten göç etmiş durumda.
  }
  return next;
}

function write(next: Progress) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Gizli sekme vb. durumlarda kayıt yapılamaz; oturum boyunca bellekte kalır.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Çalma süresini ekler; toplam süre hedefe ulaşınca dersi tamamlanmış sayar.
 * Aynı gün aynı derse ait kayıtlar tek oturum satırında birleşir.
 */
/** Çalma süresini yazar. `sureyleTamamla` false ise (tablı ders) süre dersi tamamlamaz: tamamlama temiz çalışla olur */
export function addPracticeTime(key: string, seconds: number, bpm: number, targetSeconds: number, sureyleTamamla = true) {
  if (seconds <= 0) return;
  const p = read();
  const prev = p.exercises[key];
  const total = (prev?.totalSeconds ?? 0) + seconds;
  const entry: ExerciseProgress = {
    ...prev,
    completed: (prev?.completed ?? false) || (sureyleTamamla && total >= targetSeconds),
    bestBpm: Math.max(prev?.bestBpm ?? 0, bpm),
    totalSeconds: total,
    lastPracticedAt: new Date().toISOString(),
  };
  const date = today();
  const sessions = [...p.sessions];
  const last = sessions[sessions.length - 1];
  if (last && last.date === date && last.exerciseId === key) {
    sessions[sessions.length - 1] = { ...last, seconds: last.seconds + seconds, bpm: Math.max(last.bpm, bpm) };
  } else {
    sessions.push({ date, exerciseId: key, seconds, bpm, saat: new Date().getHours() });
  }
  write({ ...p, exercises: { ...p.exercises, [key]: entry }, sessions });
}

/**
 * Temiz çalışı kaydeder (öğrenci dört ölçütü işaretleyip onaylar). Gerçek tempo `bpm` hedefin altındaysa yalnız en iyi
 * temiz tempo güncellenir; hedefte ya da üstündeyse sayaç artar ve TEMIZ_HEDEF'te ders tamamlanır.
 */
export function temizCalisKaydet(key: string, bpm: number, hedefBpm: number): { temiz: number; tamam: boolean; hedefte: boolean } {
  const p = read();
  const prev = p.exercises[key] ?? { completed: false, bestBpm: 0, totalSeconds: 0, lastPracticedAt: new Date().toISOString() };
  const hedefte = bpm >= hedefBpm;
  const temiz = (prev.temiz ?? 0) + (hedefte ? 1 : 0);
  const tamam = prev.completed || temiz >= TEMIZ_HEDEF;
  const entry: ExerciseProgress = {
    ...prev,
    temiz,
    temizBpm: Math.max(prev.temizBpm ?? 0, bpm),
    completed: tamam,
    lastPracticedAt: new Date().toISOString(),
  };
  write({ ...p, exercises: { ...p.exercises, [key]: entry } });
  return { temiz, tamam, hedefte };
}

/** Teori yolu adımının sonucunu kaydeder; geçilen adım geçilmiş kalır, en iyi yüzde saklanır */
export function saveStep(key: string, score: number, passed: boolean) {
  const p = read();
  const prev = p.steps[key];
  const entry: StepProgress = {
    best: Math.max(prev?.best ?? 0, score),
    passed: passed || !!prev?.passed,
    attempts: (prev?.attempts ?? 0) + 1,
    at: new Date().toISOString(),
  };
  const gun = today();
  write({ ...p, steps: { ...p.steps, [key]: entry }, teori: passed ? { ...p.teori, [gun]: (p.teori[gun] ?? 0) + 1 } : p.teori });
}

export function resetProgress() {
  write(EMPTY);
}

/** Bugün ya da dün biten, art arda çalışılan gün sayısı. */
export function streak(sessions: Session[]): number {
  const days = new Set(sessions.map((s) => s.date));
  const d = new Date();
  const key = () => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (!days.has(key())) d.setDate(d.getDate() - 1);
  let count = 0;
  while (days.has(key())) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return count;
}

export function totalSeconds(sessions: Session[]): number {
  return sessions.reduce((sum, s) => sum + s.seconds, 0);
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h) return `${h} sa ${m} dk`;
  if (m) return `${m} dk`;
  return `${seconds} sn`;
}

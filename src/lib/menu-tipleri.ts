// Üst menünün veri biçimi (istemcide ve sunucuda; fs yok). Üç seviye:
// ana başlık (Kurslar) › alt başlık (Elektro Gitar Teknikleri) › öğe (Alternate Picking · 129 ders). Öğenin içi kendi sayfasında.
import type { SimgeTanim } from "./simge";

/**
 * Menüdeki bağlantı. `not`: adın altında soluk kısa bilgi (seviye, ders sayısı). `songsterr`: bağlantı Songsterr'i uygulama
 * içi pencerede açar (`href` Songsterr adresi).
 */
export type Bag = { href: string; label: string; not?: string; songsterr?: boolean };

/** Alt başlık: panelin sol sütununda büyük, simgeli; adı sayfadaki bölümün adıyla aynıdır */
export type AltBaslik = {
  /** "kurslar/elektro": sunucudan gelen içerik bu anahtarla eşleşir */
  id: string;
  baslik: string;
  href: string;
  simge: SimgeTanim;
  /** Öğesi olmayan alt başlıkta orta sütunda görünen kısa açıklama */
  aciklama?: string;
  items: Bag[];
};

export type Menu = {
  id: string;
  label: string;
  /** Ana başlığın açtığı sayfa */
  href: string;
  active: (p: string) => boolean;
  altlar: AltBaslik[];
};

/** Sunucuda içerikten kurulan öğeler: alt başlık kimliği → öğeler (layout'ta bir kez, bir dakika bellekte) */
export type MenuIcerigi = Record<string, Bag[]>;

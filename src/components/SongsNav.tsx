"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { YerelNav } from "./site/Vitrin";

/** Şarkı Kütüphanesi bölümünün sekmeleri: Songsterr araması ve bantlar, Rehber Şarkılar, Tüm Şarkılar */
export const SARKI_SEKMELERI = [
  { href: "/sarki-kutuphanesi", label: "Kütüphane", match: (p: string) => p === "/sarki-kutuphanesi" },
  { href: "/sarki-kutuphanesi/rehber", label: "Rehber Şarkılar", match: (p: string) => p.startsWith("/sarki-kutuphanesi/rehber") },
  { href: "/sarki-kutuphanesi/tum", label: "Tüm Şarkılar", match: (p: string) => p.startsWith("/sarki-kutuphanesi/tum") },
];

/** Tab Oynatıcı'nın sekmeleri (04.12.2026: iki ayrı menü öğesi tek "Tab Oynatıcı" oldu): GuitarFlex parçaları ve kendi
 *  dosyaların (/kutuphane) · bilgisayardaki Guitar Pro arşivin ve tek dosya açma (/oynatici) */
export const OYNATICI_SEKMELERI = [
  { href: "/kutuphane", label: "Parçalar ve Dosyalarım", match: (p: string) => p.startsWith("/kutuphane") },
  { href: "/oynatici", label: "Arşivim", match: (p: string) => p.startsWith("/oynatici") },
];

/** Bölümün yerel gezinme çubuğu (sayfanın ilk öğesi): varsayılan Şarkı Kütüphanesi sekmeleri */
export default function SongsNav({ baslik = "Şarkı Kütüphanesi", href = "/sarki-kutuphanesi", sekmeler = SARKI_SEKMELERI }: { baslik?: string; href?: string; sekmeler?: typeof SARKI_SEKMELERI }) {
  const pathname = usePathname();
  return (
    <YerelNav baslik={baslik} href={href}>
      <span data-kagit hidden />
      {sekmeler.map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-xs transition sm:text-[13px] ${active ? "bg-ink/[0.08] font-semibold text-text" : "text-text/80 hover:text-accent"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </YerelNav>
  );
}

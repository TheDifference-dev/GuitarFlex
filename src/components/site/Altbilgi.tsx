import Link from "next/link";
import { SITE } from "@/config/site";
import { MENU_TABANI } from "@/lib/menu-tabani";

/**
 * Alt bilgideki site haritası (apple.com'daki gibi küçük, gri, sütunlu): üst menünün aynısı. Sütun başlığı ana başlığın
 * sayfası, altındakiler alt başlıklar (menü değişince harita da değişir).
 */
const SUTUNLAR = MENU_TABANI.map((m) => ({ baslik: m.label, href: m.href, items: m.altlar.map((a) => ({ href: a.href, label: a.baslik })) }));

/** Alt satırdaki küçük yardımcı bağlantılar (apple.com'daki yasal bağlantılar satırı gibi) */
const ALT_BAGLAR = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/marka", label: "Marka" },
];

/** Alt bilgi (apple.com gibi): açık gri zemin, 12 px gri yazı; kısa not, site haritası, telif satırı */
export default function Altbilgi() {
  return (
    <footer className="bg-[var(--band)] text-[12px] leading-4 tracking-[-0.01em] text-[var(--altbilgi-yazi)]">
      <div className="mx-auto max-w-[1024px] px-[22px] pb-5 pt-[17px]">
        <p className="border-b border-line pb-[11px] pt-[3px]">
          {SITE.name} kişisel bir gitar akademisidir. İlerlemen bu bilgisayarda saklanır; hiçbir ders kilitli değildir. Şarkı
          Kütüphanesi Songsterr&apos;in sitesini açar; tablar GuitarFlex&apos;e kopyalanmaz. Tab Oynatıcı&apos;daki parçalar özgün ya da kamu malı düzenlemelerdir.
        </p>
        <nav aria-label="Site haritası" className="grid grid-cols-5 gap-x-5 pt-5">
          {SUTUNLAR.map((s) => (
            <div key={s.baslik}>
              <h2 className="mb-[0.8em] font-sans text-[12px] font-semibold leading-4 tracking-[-0.01em] text-heading">
                <Link href={s.href} className="rounded hover:underline">
                  {s.baslik}
                </Link>
              </h2>
              <ul className="space-y-[0.6em]">
                {s.items.map((b) => (
                  <li key={b.href + b.label}>
                    <Link href={b.href} className="rounded transition hover:text-text hover:underline">
                      {b.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-8 flex flex-wrap items-center gap-x-[30px] gap-y-2 border-t border-line pt-[15px]">
          <p>Telif Hakkı © 2026 {SITE.name}. Kişisel kullanım.</p>
          <ul className="flex flex-wrap items-center">
            {ALT_BAGLAR.map((b, i) => (
              <li key={b.href} className={i ? "ml-[7px] border-l border-line pl-[7px] leading-3" : "leading-3"}>
                <Link href={b.href} className="rounded hover:text-text hover:underline">
                  {b.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="ml-auto">Türkiye · Türkçe</p>
        </div>
      </div>
    </footer>
  );
}

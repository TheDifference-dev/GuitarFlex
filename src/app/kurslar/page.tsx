import type { Metadata } from "next";
import Katalog from "@/components/site/Katalog";
import { Bant, HapBag, MetinBag, SayfaBasi } from "@/components/site/Vitrin";
import { getCourses } from "@/lib/courses";
import { GRUP_ADI, kursKarti } from "@/lib/katalog";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import { kursSimgesi, yerSimgesi } from "@/lib/simge";

export const metadata: Metadata = { title: "Tüm Kurslar" };

/** Kurs kataloğu: Bugün kartı, akorlar ve ısınma, elektro teknikler, stiller, ek kurslar ve müzik teorisi (arşivdekiler yok;
 *  pratik yolları 04.12.2026'dan beri yalnız Teori'de) */
export default async function CatalogPage() {
  const courses = await getCourses();
  const kartlar = courses.map((c) => kursKarti(c));
  const ders = kartlar.reduce((n, k) => n + k.ders, 0);
  return (
    <div data-kagit>
      <SayfaBasi
        simge={yerSimgesi("kurslar")}
        kirinti={[{ label: "Tüm Kurslar" }]}
        baslik="Tüm Kurslar"
        alt={`${kartlar.length} kurs, ${ders} ders. Hiçbiri kilitli değil: Bugün ekranıyla ısın, sonra istediğin tekniğe doğrudan geç.`}
      >
        {/* Alt başlıklar (menüdeki Kurslar sütunlarıyla aynı): Akorlar ve Günlük Isınma · Elektro Gitar Teknikleri · Stiller */}
        <HapBag href="#grup-akor">{GRUP_ADI.akor}</HapBag>
        <HapBag href="#grup-elektro" ikincil>
          {GRUP_ADI.elektro}
        </HapBag>
        <HapBag href="#grup-ileri" ikincil>
          {GRUP_ADI.ileri}
        </HapBag>
        <MetinBag href="/seviye" buyuk>
          Seviye Yolu
        </MetinBag>
      </SayfaBasi>
      <Bant ton="gri" className="pt-12">
        <Link href="/rutin" data-renk={kursSimgesi("gunluk-rutin").renk} className="card renkli-kart yukselen mb-8 flex items-center gap-4 p-4 pt-5" data-rutin-karti>
          <UygulamaSimgesi simge={kursSimgesi("gunluk-rutin")} boyut={44} />
          <span className="min-w-0 flex-1">
            <span className="eyebrow">Her gün · 10 dk ısınma</span>
            <span className="block text-lg font-semibold">Bugün</span>
            <span className="block text-sm text-muted">Dört adım: zamanlayıcılı ısınma, seviyene uygun teknikler, kulak ve sap, şarkı ve doğaçlama. Hepsi metronomla.</span>
          </span>
          <ArrowRight size={18} className="shrink-0 text-accent" />
        </Link>
        <Katalog kartlar={kartlar} />
      </Bant>
    </div>
  );
}

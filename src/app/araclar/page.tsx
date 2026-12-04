import type { Metadata } from "next";
import Link from "next/link";
import { Bant, MetinBag, SayfaBasi } from "@/components/site/Vitrin";
import Metronome from "@/components/Metronome";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import { yerSimgesi, yolSimgesi } from "@/lib/simge";

export const metadata: Metadata = { title: "Metronom" };

export default function ToolsPage() {
  return (
    <div>
      {/* 04.12.2026: Nota bulma testi kalktı; sapta nota bulma Klavye Görselleştirme yolunda (her denemede yeni soru, ilerleme kaydı) */}
      <SayfaBasi simge={yerSimgesi("metronom")} kirinti={[{ href: "/profil", label: "İlerleme" }, { label: "Metronom" }]} baslik="Metronom" alt="Tempoyu tut: vuruş, alt bölüm, vurgu ve sayım.">
        <MetinBag href="/teori/yol/klavye" buyuk>
          Sapta nota bulma
        </MetinBag>
        <MetinBag href="/kutuphane" buyuk>
          Tab Oynatıcı
        </MetinBag>
      </SayfaBasi>

      <Bant ton="gri">
        <section id="metronom" className="mx-auto max-w-[420px] scroll-mt-20">
          <Metronome />
        </section>
      </Bant>
      <Bant ton="beyaz">
        <ul className="mx-auto grid max-w-[1100px] gap-3 sm:grid-cols-3">
          {[
            { href: "/sap-gezgini", ad: "Sap Gezgini", not: "Bütün modlar, pentatonik kutuları, armonik ve melodik minör: notalarıyla sapta.", simge: yerSimgesi("sap-gezgini") },
            { href: "/kutuphane", ad: "Tab Oynatıcı", not: "GuitarFlex'in çok kanallı parçaları, kendi Guitar Pro dosyaların ve arşivin.", simge: yerSimgesi("kutuphane") },
            { href: "/teori/yol/klavye", ad: "Klavye Görselleştirme", not: "Sapta nota, oktav, pentatonik ve CAGED: her denemede yeni soru.", simge: yolSimgesi("klavye") },
          ].map((x) => (
            <li key={x.href}>
              <Link href={x.href} data-renk={x.simge.renk} className="card renkli-kart yukselen flex h-full items-center gap-4 p-5 pt-6">
                <UygulamaSimgesi simge={x.simge} boyut={60} />
                <span className="min-w-0">
                  <span className="block text-[19px] font-semibold leading-tight">{x.ad}</span>
                  <span className="mt-1 block text-sm text-muted">{x.not}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Bant>
    </div>
  );
}

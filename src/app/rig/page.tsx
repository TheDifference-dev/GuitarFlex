import type { Metadata } from "next";
import Link from "next/link";
import { Bant, SayfaBasi } from "@/components/site/Vitrin";
import { RIG_SIMGESI } from "@/components/rig/simge";

export const metadata: Metadata = { title: "Rig'im" };

// Rig'im şimdilik pasif (30.11.2026, Arda: "Rig'im kısmını gizle şimdilik"): menülerde yok, sayfa yalnız bilgi verir.
// Sinyal zinciri bileşeni (src/components/rig/RigSayfasi.tsx), katalog ve kayıtlar (localStorage "gf-rig") silinmedi; geri
// açmak için bu sayfada RigSayfasi'ni yeniden göster ve menüye (SiteHeader › MENULER, Altbilgi, desktop/main.cjs) ekle.
export default function RigPage() {
  return (
    <div>
      <SayfaBasi kirinti={[{ label: "Rig'im" }]} simge={RIG_SIMGESI} baslik="Rig'im" alt="Bu bölüm şimdilik kapalı. Kaydettiğin rigler bu bilgisayarda duruyor; bölüm yeniden açılınca aynen gelecek." />
      <Bant ton="gri" className="pt-10 text-center">
        <Link href="/rutin" className="btn-primary px-5 py-2.5">
          Günlük Rutin&apos;e git
        </Link>
      </Bant>
    </div>
  );
}

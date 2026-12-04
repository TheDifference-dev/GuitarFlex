import { redirect } from "next/navigation";

// Rig'im (ekipman zinciri) 04.12.2026'da kaldırıldı: kodu "arsiv/rig-2026-12" etiketinde, kayıtlar (gf-rig) tarayıcıda
// duruyor. Eski yer imleri ana sayfaya düşer.
export default function RigPage() {
  redirect("/");
}

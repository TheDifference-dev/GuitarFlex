import { redirect } from "next/navigation";

// Rig'im (ekipman zinciri) 04.12.2026'da kaldırıldı: son kodu c6d1fa3 commit'inde, kayıtlar (gf-rig) tarayıcıda
// duruyor. Eski yer imleri ana sayfaya düşer.
export default function RigPage() {
  redirect("/");
}

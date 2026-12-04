import { redirect } from "next/navigation";

// "Teknik Egzersizler" (12 elektro teknik kursu) Tüm Kurslar'ın alt kümesiydi (04.12.2026 sadeleştirme): eski bağlantılar
// Tüm Kurslar'a gider. Kurs sayfalarının kırıntısı da Tüm Kurslar'a döner (katalog.ts › AILE_ADRESI).
export default function ElectricPage() {
  redirect("/kurslar");
}

import { redirect } from "next/navigation";

// "Nasıl Çalışmalıyım?" (seviye seçici) Seviye Yolu ve Günlük Rutin ile aynı işi yapıyordu; seçeneklerinin ikisi arşivdeki
// başlangıç rehberlerine gidiyordu (30.11.2026 sadeleştirme). Eski bağlantılar Seviye Yolu'na yönlenir.
export default function NasilCalismaliyimPage() {
  redirect("/seviye");
}

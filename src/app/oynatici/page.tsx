import type { Metadata } from "next";
import { Suspense } from "react";
import PlayerLibrary from "@/components/PlayerLibrary";
import SongsNav, { OYNATICI_SEKMELERI } from "@/components/SongsNav";

export const metadata: Metadata = { title: "Tab Oynatıcı · Arşivim" };

export default function PlayerPage() {
  return (
    <div className="space-y-8">
      <SongsNav baslik="Tab Oynatıcı" href="/kutuphane" sekmeler={OYNATICI_SEKMELERI} />
      <Suspense fallback={<p className="text-muted">Yükleniyor…</p>}>
        <PlayerLibrary />
      </Suspense>
    </div>
  );
}

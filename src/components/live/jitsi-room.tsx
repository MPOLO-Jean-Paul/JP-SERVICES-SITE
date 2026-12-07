"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

declare global {
  interface Window { JitsiMeetExternalAPI?: new (domain: string, options: Record<string, unknown>) => { dispose: () => void; addListener: (e: string, fn: () => void) => void } }
}

export function JitsiRoom({ roomName, displayName, isHost, locale, subject }: { roomName: string; displayName: string; isHost: boolean; locale: string; subject: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [left, setLeft] = useState(false);
  useEffect(() => {
    if (!ready || !container.current || !window.JitsiMeetExternalAPI) return;
    const api = new window.JitsiMeetExternalAPI("meet.jit.si", {
      roomName,
      parentNode: container.current,
      width: "100%",
      height: "100%",
      lang: locale,
      userInfo: { displayName },
      configOverwrite: { prejoinPageEnabled: true, startWithAudioMuted: true, startWithVideoMuted: !isHost, disableDeepLinking: true, enableWelcomePage: false, requireDisplayName: true, readOnlyName: Boolean(displayName), defaultLanguage: locale, subject },
      interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, SHOW_BRAND_WATERMARK: false, MOBILE_APP_PROMO: false, TOOLBAR_ALWAYS_VISIBLE: false, DEFAULT_BACKGROUND: "#1b1535" },
    });
    api.addListener("readyToClose", () => setLeft(true));
    return () => api.dispose();
  }, [ready, roomName, displayName, isHost, locale, subject]);
  return (
    <div className="jp-visio-room relative aspect-video w-full overflow-hidden rounded-2xl bg-brand-950 shadow-lg">
      <Script src="https://meet.jit.si/external_api.js" strategy="afterInteractive" onLoad={() => setReady(true)} onError={() => setFailed(true)} />
      <div ref={container} className="absolute inset-0" />
      {!ready && !failed ? <div role="status" className="jp-visio-status text-white/80"><Loader2 className="size-8 animate-spin" aria-hidden="true" /><p className="text-sm">Préparation de la salle…</p></div> : null}
      {failed ? <div className="jp-visio-status text-white"><TriangleAlert className="size-8 text-amber-300" aria-hidden="true" /><h3 className="font-semibold text-white" role="alert">La visioconférence n’a pas pu se charger</h3><p className="text-sm text-white/80">Vérifiez votre connexion puis rechargez la page.</p><Button variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10" onClick={() => location.reload()}>Recharger</Button></div> : null}
      {left ? <div className="jp-visio-status bg-brand-950 text-white"><h3 className="h3 text-white">Vous avez quitté la salle</h3><Button onClick={() => location.reload()}>Rejoindre à nouveau</Button></div> : null}
    </div>
  );
}

"use client";
import { useState } from "react";
type PushSDK={
  init(options:{appId:string;serviceWorkerPath:string;serviceWorkerParam:{scope:string};notifyButton:{enable:boolean};autoResubscribe:boolean}):Promise<void>;
  User:{PushSubscription:{optIn():Promise<void>;optOut():Promise<void>;optedIn:boolean}};
};
type PushWindow=Window & {OneSignalDeferred?:Array<(sdk:PushSDK)=>Promise<void>>};
let sdkPromise:Promise<PushSDK>|undefined;
function load(appId:string) {
  if(sdkPromise) return sdkPromise;
  sdkPromise=new Promise<PushSDK>((resolve,reject)=>{
    const w=window as PushWindow;
    w.OneSignalDeferred=w.OneSignalDeferred||[];
    w.OneSignalDeferred.push(async sdk=>{
      try{await sdk.init({appId,serviceWorkerPath:"push/onesignal/OneSignalSDKWorker.js",serviceWorkerParam:{scope:"/push/onesignal/"},notifyButton:{enable:false},autoResubscribe:false});window.clearTimeout(timeout);resolve(sdk);}catch(error){window.clearTimeout(timeout);reject(error);}
    });
    const timeout=window.setTimeout(()=>reject(new Error("SDK indisponible")),15000);
    const script=document.createElement("script");script.src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";script.async=true;script.onerror=()=>{window.clearTimeout(timeout);reject(new Error("SDK indisponible"));};document.head.append(script);
  });
  return sdkPromise;
}
export function CampaignPush({appId}:{appId:string}) {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const [sdk,setSdk]=useState<PushSDK|null>(null);
  async function change(on:boolean) {
    if(busy)return;
    if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window)){setMessage("Ce navigateur ne permet pas les notifications Web dans ce contexte.");return;}
    setBusy(true);
    try{
      if(!sdk){const loaded=await load(appId);setSdk(loaded);setMessage("Service prêt. Choisissez maintenant Activer ou Désactiver.");return;}
      if(on){await sdk.User.PushSubscription.optIn();setMessage("Demande effectuée. Vérifiez l’autorisation de votre navigateur.");}
      else {await sdk.User.PushSubscription.optOut();setMessage("Notifications publicitaires désactivées.");}
    }catch{setMessage("Service indisponible. Vous pouvez également gérer les autorisations dans les paramètres du navigateur.");}
    finally{setBusy(false);}
  }
  return <section className="mb-6 rounded-xl border bg-panel p-4 space-y-3"><h2 className="font-semibold">Recevoir les nouvelles offres</h2><p className="text-sm text-copy">Facultatif : en activant les notifications, vous autorisez OneSignal à gérer votre abonnement Web Push aux annonces de JP Services. Désactivation à tout moment ici ou dans le navigateur.</p><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>void change(true)} className="min-h-11 rounded-lg border px-4 text-sm font-semibold">{sdk?"Activer les notifications":"Configurer les notifications"}</button><button type="button" disabled={busy} onClick={()=>void change(false)} className="min-h-11 rounded-lg border px-4 text-sm">Désactiver</button></div><p role="status" className="text-sm text-muted">{message}</p></section>;
}

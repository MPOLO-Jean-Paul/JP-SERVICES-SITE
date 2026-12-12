"use server";
import { revalidatePath } from "next/cache";
import { requireAdminAction, audit, fail, ok } from "./_helpers";
import type { FormState } from "@/server/actions/contact";
import { sendCampaignPush } from "@/server/services/campaign-push";
export async function dispatchCampaignPush(id:number,_prev:FormState,fd:FormData):Promise<FormState> {
  await requireAdminAction();
  if(!Number.isSafeInteger(id)||id<1||fd.get("confirm_push")!=="1") return fail("Confirmez explicitement l’envoi.");
  try {
    const status=await sendCampaignPush(id);
    await audit("campaign.push","campaign:"+id,{status});
    revalidatePath("/admin/publicites");
    if(status==="accepted") return ok("Demande acceptée par OneSignal. La livraison aux appareils n’est pas garantie.");
    return fail(status==="disabled"?"Web Push non configuré.":status==="no_recipients"?"Aucun destinataire joignable.":status==="rejected"?"Requête refusée par le fournisseur.":status==="unavailable"?"Campagne inactive ou envoi déjà demandé.":"Résultat incertain. Vérifiez OneSignal avant toute nouvelle diffusion.");
  } catch {return fail("Résultat non confirmé. Vérifiez OneSignal ; aucun renvoi automatique.");}
}

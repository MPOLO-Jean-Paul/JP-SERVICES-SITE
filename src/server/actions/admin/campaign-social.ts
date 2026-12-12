"use server";
import { revalidatePath } from "next/cache";
import { requireAdminAction,audit,fail,ok } from "./_helpers";
import { isSocialChannel } from "@/lib/campaign-social";
import { publishSocialCampaign } from "@/server/services/campaign-social";
import type { FormState } from "@/server/actions/contact";
export async function publishSocialAction(id:number,channel:string,_prev:FormState,fd:FormData):Promise<FormState>{
  await requireAdminAction();
  if(!Number.isSafeInteger(id)||id<1||!isSocialChannel(channel)||fd.get("confirm_"+channel)!=="1")return fail("Confirmez la publication sur le canal choisi.");
  try{
    const status=await publishSocialCampaign(id,channel);
    await audit("campaign.social","campaign:"+id,{channel,status});
    revalidatePath("/admin/publicites");
    if(status==="published")return ok("Publication confirmée par la plateforme.");
    return fail(status==="disabled"?"Canal non configuré.":status==="unavailable"?"Campagne inactive ou publication déjà demandée.":status==="rejected"?"Publication refusée par le fournisseur.":"Résultat incertain : vérifiez le canal avant tout nouvel envoi.");
  }catch{return fail("Résultat non confirmé. Aucun renvoi automatique.");}
}

export const SOCIAL_CHANNELS = ["facebook","telegram"] as const;
export type SocialChannel = typeof SOCIAL_CHANNELS[number];
export const SOCIAL_LABELS:Record<SocialChannel,string>={facebook:"Page Facebook",telegram:"Chaîne Telegram"};
export function isSocialChannel(value:string):value is SocialChannel {
  return SOCIAL_CHANNELS.some(channel=>channel===value);
}
export function socialMessage(title:string,body:string):string {
  return title.trim()+"\n\n"+body.trim().slice(0,1800);
}
export function socialResult(channel:SocialChannel,ok:boolean,status:number,data:unknown):{status:string;id:string} {
  if(!ok)return {status:status>=400&&status<500&&status!==429?"rejected":"unknown",id:""};
  if(typeof data!=="object"||data===null)return {status:"unknown",id:""};
  const obj=data as {id?:unknown;ok?:unknown;result?:{message_id?:unknown}};
  if(channel==="facebook"&&typeof obj.id==="string"&&/^[0-9_]{1,100}$/.test(obj.id))return {status:"published",id:obj.id};
  if(channel==="telegram"&&obj.ok===true&&typeof obj.result?.message_id==="number"&&Number.isSafeInteger(obj.result.message_id)&&obj.result.message_id>0)return {status:"published",id:String(obj.result.message_id)};
  return {status:"unknown",id:""};
}

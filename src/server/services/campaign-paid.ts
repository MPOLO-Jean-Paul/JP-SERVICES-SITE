import "server-only";
import { paidDates, paidId, parseGoogleReport, parseMetaReport, type PaidPeriod, type PaidResult } from "@/lib/campaign-paid";
const env=(key:string)=>process.env[key]?.trim()??"";
const enabled=()=>process.env.JP_PREVIEW_MODE!=="1"&&env("JP_PAID_REPORTING_ENABLED")==="1";
const version=(v:string)=>/^v[0-9]{1,2}(?:\.[0-9]{1,2})?$/.test(v);
function googleConfig(){
  const cfg={version:env("JP_GOOGLE_ADS_VERSION"),customer:env("JP_GOOGLE_ADS_CUSTOMER_ID"),manager:env("JP_GOOGLE_ADS_LOGIN_CUSTOMER_ID"),developer:env("JP_GOOGLE_ADS_DEVELOPER_TOKEN"),client:env("JP_GOOGLE_ADS_CLIENT_ID"),secret:env("JP_GOOGLE_ADS_CLIENT_SECRET"),refresh:env("JP_GOOGLE_ADS_REFRESH_TOKEN")};
  return enabled()&&/^v\d{1,2}$/.test(cfg.version)&&/^\d{10}$/.test(cfg.customer)&&(!cfg.manager||/^\d{10}$/.test(cfg.manager))&&cfg.developer&&cfg.client&&cfg.secret&&cfg.refresh?cfg:null;
}
function metaConfig(){
  const cfg={version:env("JP_META_ADS_VERSION"),token:env("JP_META_ADS_READ_TOKEN"),account:env("JP_META_ADS_ACCOUNT_ID")};
  return enabled()&&version(cfg.version)&&cfg.token&&paidId(cfg.account)?cfg:null;
}
export function paidAvailability(){return {google:!!googleConfig(),meta:!!metaConfig()};}
const options=()=>({cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)} as const);
async function json(response:Response):Promise<unknown>{
  if(!response.ok)throw Error("Provider request failed");
  return response.json();
}
export async function googleReport(id:string,period:PaidPeriod):Promise<PaidResult>{
  if(!paidId(id))return {state:"unlinked"};
  const cfg=googleConfig();if(!cfg)return {state:"disabled"};
  try{
    const token=await json(await fetch("https://oauth2.googleapis.com/token",{...options(),method:"POST",body:new URLSearchParams({grant_type:"refresh_token",client_id:cfg.client,client_secret:cfg.secret,refresh_token:cfg.refresh})})) as {access_token?:unknown};
    if(typeof token.access_token!=="string"||!token.access_token)return {state:"error"};
    const dates=paidDates(period);
    const query="SELECT campaign.id, customer.currency_code, metrics.impressions, metrics.clicks, metrics.cost_micros FROM campaign WHERE campaign.id = "+id+" AND segments.date BETWEEN '"+dates.start+"' AND '"+dates.end+"'";
    const body=await json(await fetch("https://googleads.googleapis.com/"+cfg.version+"/customers/"+cfg.customer+"/googleAds:search",{...options(),method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token.access_token,"developer-token":cfg.developer,...(cfg.manager?{"login-customer-id":cfg.manager}:{})},body:JSON.stringify({query})}));
    return parseGoogleReport(body,id,dates);
  }catch{return {state:"error"};}
}
export async function metaReport(id:string,period:PaidPeriod):Promise<PaidResult>{
  if(!paidId(id))return {state:"unlinked"};
  const cfg=metaConfig();if(!cfg)return {state:"disabled"};
  try{
    const dates=paidDates(period);
    const url=new URL("https://graph.facebook.com/"+cfg.version+"/"+id+"/insights");
    url.searchParams.set("fields","account_id,account_currency,impressions,clicks,spend,date_start,date_stop");
    url.searchParams.set("time_range",JSON.stringify({since:dates.start,until:dates.end}));
    const body=await json(await fetch(url,{...options(),headers:{Authorization:"Bearer "+cfg.token}}));
    return parseMetaReport(body,cfg.account,dates);
  }catch{return {state:"error"};}
}

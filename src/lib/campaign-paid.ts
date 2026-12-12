export const PAID_PERIODS=["7","30","90"] as const;
export type PaidPeriod=typeof PAID_PERIODS[number];
export type PaidProvider="google"|"meta";
export type PaidMetrics={currency:string;impressions:number;clicks:number;spend:number;start:string;end:string};
export type PaidResult={state:"ok";metrics:PaidMetrics}|{state:"disabled"|"unlinked"|"empty"|"error"};
export function paidId(value:string):boolean{return /^[1-9][0-9]{0,29}$/.test(value);}
export function paidPeriod(value:string|undefined):PaidPeriod{return PAID_PERIODS.find(p=>p===value)??"30";}
function numeric(value:unknown,integer=false):number|null{
  if(typeof value!=="string"&&typeof value!=="number")return null;
  if(typeof value==="string"&&!/^\d+(?:\.\d+)?$/.test(value))return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0&&(!integer||Number.isSafeInteger(n))?n:null;
}
export function parsePaidMetrics(raw:{currency:unknown;impressions:unknown;clicks:unknown;spend:unknown;start:string;end:string},micros=false):PaidMetrics|null{
  const impressions=numeric(raw.impressions,true),clicks=numeric(raw.clicks,true),spend=numeric(raw.spend,micros);
  if(typeof raw.currency!=="string"||!(/^[A-Z]{3}$/).test(raw.currency)||impressions===null||clicks===null||spend===null)return null;
  return {currency:raw.currency,impressions,clicks,spend:micros?spend/1_000_000:spend,start:raw.start,end:raw.end};
}
export function paidCostPerClick(metrics:PaidMetrics):number|null{return metrics.clicks>0?metrics.spend/metrics.clicks:null;}
export function paidDates(period:PaidPeriod,now=new Date()){
  const end=new Date(now.getTime()-86400000);
  const start=new Date(end.getTime()-(Number(period)-1)*86400000);
  return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10)};
}

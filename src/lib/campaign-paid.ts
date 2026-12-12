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

function object(value:unknown):Record<string,unknown>|null {
  return typeof value==="object" && value!==null && !Array.isArray(value) ? value as Record<string,unknown> : null;
}
// Validate provider payloads at the boundary. Empty results are not zero spend.
export function parseGoogleReport(payload:unknown,id:string,dates:{start:string;end:string}):PaidResult {
  const body=object(payload);
  if(!body||body.error||body.nextPageToken)return {state:"error"};
  if(body.results===undefined || (Array.isArray(body.results)&&body.results.length===0))return {state:"empty"};
  if(!Array.isArray(body.results)||body.results.length!==1)return {state:"error"};
  const row=object(body.results[0]),campaign=object(row?.campaign),customer=object(row?.customer),metrics=object(row?.metrics);
  if(!row||!campaign||String(campaign.id)!==id||!customer||!metrics)return {state:"error"};
  // Protobuf JSON can omit scalar zero values; only default fields inside a valid metrics object.
  const parsed=parsePaidMetrics({currency:customer.currencyCode,impressions:metrics.impressions===undefined?0:metrics.impressions,clicks:metrics.clicks===undefined?0:metrics.clicks,spend:metrics.costMicros===undefined?0:metrics.costMicros,...dates},true);
  return parsed?{state:"ok",metrics:parsed}:{state:"error"};
}
export function parseMetaReport(payload:unknown,account:string,dates:{start:string;end:string}):PaidResult {
  const body=object(payload);
  if(!body||body.error||object(body.paging)?.next||!Array.isArray(body.data))return {state:"error"};
  if(body.data.length===0)return {state:"empty"};
  if(body.data.length!==1)return {state:"error"};
  const row=object(body.data[0]);
  if(!row||row.account_id!==account||row.date_start!==dates.start||row.date_stop!==dates.end)return {state:"error"};
  const metrics=parsePaidMetrics({currency:row.account_currency,impressions:row.impressions,clicks:row.clicks,spend:row.spend,...dates});
  return metrics?{state:"ok",metrics}:{state:"error"};
}

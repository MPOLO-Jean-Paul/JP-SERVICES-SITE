import {describe,it,expect} from "vitest";
import {paidId,paidPeriod,paidDates,parsePaidMetrics,paidCostPerClick,parseGoogleReport,parseMetaReport} from "@/lib/campaign-paid";
describe("paid reporting",()=>{
  it("rejects invalid ids and periods",()=>{expect(paidId("123456")).toBe(true);expect(paidId("1 OR 1=1")).toBe(false);expect(paidPeriod("999")).toBe("30");});
  it("uses completed UTC dates",()=>expect(paidDates("7",new Date("2026-12-12T12:00:00Z"))).toEqual({start:"2026-12-05",end:"2026-12-11"}));
  it("converts micros without mixing currencies or pretending no data is zero",()=>{
    const data={currency:"USD",impressions:"1000",clicks:"25",spend:"12500000",start:"2026-12-01",end:"2026-12-11"};
    const m=parsePaidMetrics(data,true)!;
    expect(m.spend).toBe(12.5);expect(paidCostPerClick(m)).toBe(0.5);
    expect(parsePaidMetrics({...data,spend:null},true)).toBeNull();
    expect(parsePaidMetrics({...data,currency:"unknown"},true)).toBeNull();
    expect(paidCostPerClick({...m,clicks:0})).toBeNull();
  });
});

describe("provider response validation (offline fixtures)",()=>{
  const dates={start:"2026-12-05",end:"2026-12-11"};
  const row={campaign:{id:"42"},customer:{currencyCode:"USD"},metrics:{impressions:"1000",clicks:"25",costMicros:"12500000"}};
  it("validates Google campaign identity, array boundaries and missing metrics",()=>{
    expect(parseGoogleReport({results:[row]},"42",dates)).toMatchObject({state:"ok",metrics:{spend:12.5}});
    expect(parseGoogleReport({results:[]},"42",dates)).toEqual({state:"empty"});
    expect(parseGoogleReport({results:[null]},"42",dates)).toEqual({state:"error"});
    expect(parseGoogleReport({results:[row]},"43",dates)).toEqual({state:"error"});
    expect(parseGoogleReport({results:[{...row,metrics:null}]},"42",dates)).toEqual({state:"error"});
    expect(parseGoogleReport({results:[row],nextPageToken:"page"},"42",dates)).toEqual({state:"error"});
    expect(parseGoogleReport({results:[{...row,metrics:{}}]},"42",dates)).toMatchObject({state:"ok",metrics:{spend:0,clicks:0}});
  });
  it("validates Meta account, period and money",()=>{
    const meta={account_id:"123",account_currency:"EUR",impressions:"200",clicks:"5",spend:"2.50",date_start:dates.start,date_stop:dates.end};
    expect(parseMetaReport({data:[meta]},"123",dates)).toMatchObject({state:"ok",metrics:{spend:2.5,currency:"EUR"}});
    expect(parseMetaReport({data:[meta]},"999",dates)).toEqual({state:"error"});
    expect(parseMetaReport({data:[{...meta,date_stop:"2026-12-10"}]},"123",dates)).toEqual({state:"error"});
    expect(parseMetaReport({data:[{...meta,spend:null}]},"123",dates)).toEqual({state:"error"});
    expect(parseMetaReport({data:[]},"123",dates)).toEqual({state:"empty"});
    expect(parseMetaReport({data:[null]},"123",dates)).toEqual({state:"error"});
  });
});

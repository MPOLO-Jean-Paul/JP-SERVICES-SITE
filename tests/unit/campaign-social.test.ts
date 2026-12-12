import {describe,it,expect} from "vitest";
import {socialMessage,socialResult,isSocialChannel} from "@/lib/campaign-social";
describe("publication sociale",()=>{
  it("n'autorise que les canaux configurables",()=>{expect(isSocialChannel("facebook")).toBe(true);expect(isSocialChannel("instagram")).toBe(false);});
  it("distingue confirmation et réponse incertaine",()=>{
    expect(socialResult("facebook",true,200,{id:"123_456"})).toEqual({status:"published",id:"123_456"});
    expect(socialResult("telegram",true,200,{ok:true,result:{message_id:42}})).toEqual({status:"published",id:"42"});
    expect(socialResult("telegram",true,200,{ok:false}).status).toBe("unknown");
    expect(socialResult("facebook",false,429,{}).status).toBe("unknown");
    expect(socialResult("facebook",false,403,{}).status).toBe("rejected");
  });
  it("borne le texte sans formatage injecté",()=>{expect(socialMessage("Titre","x".repeat(2500)).length).toBeLessThan(1900);});
});

import {describe,it,expect} from "vitest";
import {teamErrorCode,teamErrorMessage} from "@/lib/team-save-error";
describe("diagnostic d'enregistrement équipe",()=>{
  it("identifie les refus S3 et les erreurs PostgreSQL imbriquées sans exposer les détails",()=>{
    expect(teamErrorCode({name:"AccessDenied",message:"private"})).toBe("AccessDenied");
    expect(teamErrorCode({cause:{code:"23505",detail:"private"}})).toBe("23505");
    expect(teamErrorMessage("photo","AccessDenied")).toContain("sans photo");
    expect(teamErrorMessage("database","23505")).toContain("conflit");
    expect(teamErrorCode({code:"private secret with spaces"})).toBe("unknown");
    expect(teamErrorMessage("database","unknown")).not.toContain("photo");
  });
});

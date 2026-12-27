import { describe, expect, it } from "vitest";
import { adminMeetingHref } from "@/lib/live-link";
describe("salle de visioconférence depuis la console", () => {
  it("conserve le parcours existant hors isolation et ne charge aucun script tiers dans l'origine admin", () => {
    expect(adminMeetingHref(12,"JPServicesFormation123",false)).toBe("/visio/12");
    expect(adminMeetingHref(12,"JPServicesFormation123",true)).toBe("https://meet.jit.si/JPServicesFormation123");
    expect(adminMeetingHref(12,"//evil.example/room",true)).toBeNull();
    expect(adminMeetingHref(12,"../",true)).toBeNull();
    expect(adminMeetingHref(0,"room",true)).toBeNull();
  });
});

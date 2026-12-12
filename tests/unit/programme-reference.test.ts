import { describe, expect, it, vi } from "vitest";
vi.mock("@/env",()=>({env:{APP_SECRET:"unit-only-programme-reference-secret"}}));
import { programmeReference, programmePath, resolveProgrammeReference } from "@/server/auth/programme-reference";
describe("opaque private programme reference",()=>{
  it("is stable, URL safe and scoped to the user and formation",()=>{
    const ref=programmeReference(12,34);
    expect(ref).toMatch(/^prg_[A-Za-z0-9_-]{43}$/);
    expect(programmeReference(12,34)).toBe(ref);
    expect(programmeReference(13,34)).not.toBe(ref);
    expect(programmeReference(12,35)).not.toBe(ref);
    expect(programmePath(12,34)).toBe("/abonnements/programme/"+ref);
  });
  it("resolves only an owned enrollment and rejects unrelated users or malformed identifiers",()=>{
    const ref=programmeReference(12,34);
    expect(resolveProgrammeReference(ref,12,[35,34])).toBe(34);
    expect(resolveProgrammeReference(ref,12,[35])).toBeUndefined();
    expect(resolveProgrammeReference(ref,13,[34])).toBeUndefined();
    expect(resolveProgrammeReference("invalid",12,[34])).toBeUndefined();
    const altered=ref.slice(0,-1)+(ref.endsWith("A")?"B":"A");
    expect(resolveProgrammeReference(altered,12,[34])).toBeUndefined();
  });
});

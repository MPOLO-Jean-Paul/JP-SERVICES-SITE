import {describe,it,expect} from "vitest";
import {isR2Endpoint} from "@/lib/r2-storage";
describe("R2 compatibility scope",()=>{
  it("recognizes standard and jurisdictional endpoints",()=>{
    expect(isR2Endpoint("https://account.r2.cloudflarestorage.com")).toBe(true);
    expect(isR2Endpoint("https://account.eu.r2.cloudflarestorage.com")).toBe(true);
  });
  it("does not alter AWS S3 or unrelated endpoints",()=>{
    expect(isR2Endpoint("https://s3.amazonaws.com")).toBe(false);
    expect(isR2Endpoint("https://account.r2.cloudflarestorage.com.evil.test")).toBe(false);
    expect(isR2Endpoint(undefined)).toBe(false);
  });
});

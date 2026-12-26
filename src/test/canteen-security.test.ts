import { describe, expect, it } from "vitest";
import { isMenuPhotoPath, validateManagementPin } from "@/lib/canteen-security";

describe("management access", () => {
  it("rejects the former public default when no private PIN exists", () => {
    expect(() => validateManagementPin("KCET2026", undefined)).toThrow("not configured");
    expect(() => validateManagementPin("KCET2026", "")).toThrow("not configured");
  });
  it("accepts only the configured private credential, preserving case", () => {
    expect(() => validateManagementPin("test-only-Pin", "test-only-Pin")).not.toThrow();
    expect(() => validateManagementPin("TEST-ONLY-PIN", "test-only-Pin")).toThrow();
    expect(() => validateManagementPin("KCET2026", "test-only-Pin")).toThrow();
  });
});

describe("private menu-photo access", () => {
  it("accepts object paths but rejects external URLs and traversal", () => {
    expect(isMenuPhotoPath("dish-photos/photo.jpg")).toBe(true);
    expect(isMenuPhotoPath("https://example.com/private.jpg")).toBe(false);
    expect(isMenuPhotoPath("../private.jpg")).toBe(false);
    expect(isMenuPhotoPath("/private.jpg")).toBe(false);
    expect(isMenuPhotoPath("photo.jpg?token=anything")).toBe(false);
  });
});
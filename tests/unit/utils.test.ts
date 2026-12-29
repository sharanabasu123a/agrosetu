import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn utility", () => {
  it("combines class names and ignores falsy values", () => {
    expect(cn("px-4", false && "hidden", undefined, "py-2")).toBe("px-4 py-2");
  });

  it("deduplicates conflicting Tailwind utility classes", () => {
    expect(cn("px-2 text-sm", "px-6")).toBe("text-sm px-6");
  });
});

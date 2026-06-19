import { describe, expect, it } from "vitest";
import en from "./en";
import vi from "./vi";

function shape(value) {
  if (typeof value === "function") return "function";
  if (Array.isArray(value)) return value.map(shape);
  if (!value || typeof value !== "object") return typeof value;
  return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, shape(value[key])])
  );
}

describe("Coach i18n", () => {
  it("keeps English and Vietnamese Coach schemas in parity", () => {
    expect(shape(vi.coach)).toEqual(shape(en.coach));
  });

  it("contains no empty Coach UI translations", () => {
    for (const locale of [vi.coach, en.coach]) {
      for (const [key, value] of Object.entries(locale.ui)) {
        if (typeof value === "string") {
          expect(value.trim(), `coach.ui.${key}`).not.toBe("");
        }
      }
    }
  });
});

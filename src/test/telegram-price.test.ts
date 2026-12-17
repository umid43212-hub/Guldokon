import { describe, expect, it } from "vitest";
import { parsePrice } from "@/lib/telegram-price";

describe("parsePrice", () => {
  it("reads plain and spaced so'm amounts", () => {
    expect(parsePrice("350000")).toBe(350000);
    expect(parsePrice("350 000 so'm")).toBe(350000);
    expect(parsePrice("1.200.000")).toBe(1200000);
  });
  it("reads ming and mln", () => {
    expect(parsePrice("350 ming")).toBe(350000);
    expect(parsePrice("1,2 mln")).toBe(1200000);
  });
  it("rejects text that is not a price", () => {
    expect(parsePrice("qimmat")).toBeNull();
    expect(parsePrice("atirgul 51 dona")).toBeNull();
    expect(parsePrice("")).toBeNull();
  });
});

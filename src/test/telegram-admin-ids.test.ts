import { describe, expect, it } from "vitest";
import { parseAdminIds, parseTelegramId } from "@/lib/telegram-admin-ids";

describe("parseTelegramId", () => {
  it("accepts a plain numeric Telegram ID", () => {
    expect(parseTelegramId(" 123456789 ")).toBe(123456789);
  });
  it("rejects usernames, negative and broken values", () => {
    expect(parseTelegramId("@umid")).toBeNull();
    expect(parseTelegramId("-100123456")).toBeNull();
    expect(parseTelegramId("12 34")).toBeNull();
    expect(parseTelegramId("")).toBeNull();
  });
});

describe("parseAdminIds", () => {
  it("reads several IDs and drops repeats and junk", () => {
    expect(parseAdminIds("123456789, 987654321\n123456789 abc")).toEqual([123456789, 987654321]);
  });
  it("is empty when the setting is missing", () => {
    expect(parseAdminIds(undefined)).toEqual([]);
  });
});

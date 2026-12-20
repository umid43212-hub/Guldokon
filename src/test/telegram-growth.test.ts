import { describe, expect, it } from "vitest";
import { isSubscribedStatus, parseChannels, parseReferrer } from "@/lib/telegram-growth";

describe("required channels", () => {
  it("reads names, @names and t.me addresses, without repeats", () => {
    expect(parseChannels("@guldokon, https://t.me/Buxoro_gullar guldokon")).toEqual(["@guldokon", "@Buxoro_gullar"]);
  });
  it("is empty when nothing valid is given, which turns the requirement off", () => {
    expect(parseChannels("")).toEqual([]);
    expect(parseChannels("ab, -100123")).toEqual([]);
  });
  it("counts members and admins as subscribed, not people who left", () => {
    expect(isSubscribedStatus("member")).toBe(true);
    expect(isSubscribedStatus("administrator")).toBe(true);
    expect(isSubscribedStatus("left")).toBe(false);
    expect(isSubscribedStatus("kicked")).toBe(false);
  });
});

describe("referral link", () => {
  it("reads the inviter from the start payload", () => {
    expect(parseReferrer("r_8787603995", 1234567)).toBe(8787603995);
  });
  it("ignores self-invites and other payloads", () => {
    expect(parseReferrer("r_1234567", 1234567)).toBeNull();
    expect(parseReferrer("o_abcdef", 1234567)).toBeNull();
    expect(parseReferrer("ABC123", 1234567)).toBeNull();
  });
});

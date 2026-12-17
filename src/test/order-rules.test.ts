import { describe, expect, it } from "vitest";
import { canConfirmReceipt } from "@/lib/order-rules";

describe("buyer receipt confirmation", () => {
  it("is offered once the order is on its way or delivered", () => {
    expect(canConfirmReceipt("delivering")).toBe(true);
    expect(canConfirmReceipt("done")).toBe(true);
  });
  it("is not offered before shipping, after cancelling or twice", () => {
    for (const status of ["new", "confirmed", "cancelled", "received"]) expect(canConfirmReceipt(status)).toBe(false);
  });
});

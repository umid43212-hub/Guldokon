import { describe, expect, it } from "vitest";
import { parseLocation } from "@/lib/location";

describe("parseLocation", () => {
  it("reads a plain latitude, longitude pair", () => {
    expect(parseLocation("39.7747, 64.4286")).toEqual({ lat: 39.7747, lng: 64.4286 });
  });
  it("reads a Google maps address", () => {
    expect(parseLocation("https://www.google.com/maps/place/Buxoro/@39.7747,64.4286,15z")).toEqual({ lat: 39.7747, lng: 64.4286 });
  });
  it("reads a Yandex address, where longitude comes first", () => {
    expect(parseLocation("https://yandex.uz/maps/?ll=64.4286%2C39.7747&z=16")).toEqual({ lat: 39.7747, lng: 64.4286 });
  });
  it("rejects text without coordinates and impossible points", () => {
    expect(parseLocation("https://maps.app.goo.gl/abcDEF")).toBeNull();
    expect(parseLocation("Buxoro sagdiana")).toBeNull();
    expect(parseLocation("120.5, 64.4")).toBeNull();
  });
});

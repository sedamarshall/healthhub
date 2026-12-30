// Unit tests for the delivery address form: required fields, map links, and the one-line address. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addressLine, mapLink, parseDetails, readAddress, savedAddress } from "../../src/lib/address";

const flat = { area: "Westlands", street: "Mpaka Road", landmark: "Sarit Centre", propertyType: "apartment", building: "Acacia Court", block: "C", floor: "3", unit: "4B" };

test("map links: only Google Maps links, coordinates and Plus Codes are accepted", () => {
  assert.equal(mapLink("https://maps.app.goo.gl/AbC123"), "https://maps.app.goo.gl/AbC123");
  assert.equal(mapLink("My place https://maps.app.goo.gl/AbC123?g_st=aw"), "https://maps.app.goo.gl/AbC123?g_st=aw", "text shared from the app");
  assert.ok(mapLink("https://www.google.com/maps/place/Sarit/@-1.26,36.8,17z"));
  assert.ok(mapLink("http://maps.google.com/?q=-1.26,36.8")?.startsWith("https://"));
  assert.equal(mapLink("-1.286400, 36.817200"), "https://www.google.com/maps/search/?api=1&query=-1.286400,36.817200");
  assert.ok(mapLink("PRC5+3J Nairobi")?.includes("PRC5%2B3J"));
  for (const bad of ["javascript:alert(1)", "https://evil.example/maps", "https://google.com.evil.example/maps", "https://www.google.com/url?q=https://evil.example", "https://www.google.com@evil.example/maps", "https://user@www.google.com/maps", "Westlands", "200, 300", "95, 36"]) assert.equal(mapLink(bad), null, bad);
});

test("address: asks only what the property type needs", () => {
  assert.equal(readAddress(flat).error, undefined);
  assert.match(readAddress({ ...flat, building: "" }).error!, /building/);
  assert.match(readAddress({ ...flat, area: " " }).error!, /area/);
  assert.match(readAddress({ ...flat, propertyType: "toString" }).error!, /property type/);
  const house = readAddress({ ...flat, propertyType: "house", building: "", unit: "Black gate" });
  assert.equal(house.details?.floor, "", "a house has no floor");
  assert.match(readAddress({ ...flat, propertyType: "house", unit: "" }).error!, /house number/);
  assert.equal(readAddress({ ...flat, altPhone: "0712 345 678" }).details?.altPhone, "254712345678");
  assert.match(readAddress({ ...flat, altPhone: "123" }).error!, /alternative phone/);
  assert.match(readAddress({ ...flat, mapPin: "https://evil.example" }).error!, /map location/);
});

test("address line reads from the door outwards", () => {
  assert.equal(addressLine(flat), "Unit 4B, Floor 3, Block C, Acacia Court, Mpaka Road, near Sarit Centre, Westlands");
  assert.equal(addressLine({ propertyType: "house", unit: "Black gate", street: "Ngong Rd", landmark: "opposite Shell", area: "Karen" }), "Black gate, Ngong Rd, opposite Shell, Karen");
});

test("saved addresses: old one-line addresses still prefill, broken data is ignored", () => {
  assert.equal(parseDetails("{oops"), null);
  assert.equal(parseDetails(null), null);
  assert.equal(savedAddress({ street: "Mpaka Rd", town: "Westlands" }).street, "Mpaka Rd, Westlands");
  assert.equal(savedAddress({ addressDetails: JSON.stringify(flat), street: "x" }).area, "Westlands");
});

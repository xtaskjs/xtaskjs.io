import assert from "node:assert/strict";
import test from "node:test";
import { resolveRequestAccessLocation } from "../../src/shared/infrastructure/http/request-access-location";

test("resolves GeoIP locations for IPv4 and IPv6 addresses", () => {
  const ipv4 = resolveRequestAccessLocation({ socket: { remoteAddress: "8.8.8.8" } });
  const ipv6 = resolveRequestAccessLocation({ socket: { remoteAddress: "2001:4860:4860::8888" } });

  assert.equal(ipv4.ipAddress, "8.8.8.8");
  assert.equal(ipv4.countryCode, "US");
  assert.equal(ipv6.ipAddress, "2001:4860:4860::8888");
  assert.equal(ipv6.countryCode, "US");
});

test("returns an empty location for an unknown address", () => {
  const location = resolveRequestAccessLocation({ socket: { remoteAddress: "192.0.2.1" } });

  assert.equal(location.ipAddress, "192.0.2.1");
  assert.equal(location.countryCode, null);
  assert.equal(location.countryName, null);
  assert.equal(location.region, null);
  assert.equal(location.city, null);
  assert.equal(location.locationLabel, null);
});

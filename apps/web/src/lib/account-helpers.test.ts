import assert from "node:assert/strict";
import test from "node:test";
import {
  computeAccountSafetySummary,
  formatFriendlyExpiry,
  formatFriendlyIp,
  formatFriendlyNameSuggestion,
  getInitials,
  parseFriendlyDevice,
} from "./account-helpers";

test("parseFriendlyDevice converts raw user agents into readable browser and OS names", () => {
  const winChrome = parseFriendlyDevice(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  );
  assert.equal(winChrome.deviceName, "Chrome on Windows");
  assert.equal(winChrome.deviceType, "Desktop");

  const iphoneSafari = parseFriendlyDevice(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
  );
  assert.equal(iphoneSafari.deviceName, "Safari on iPhone");
  assert.equal(iphoneSafari.deviceType, "Mobile");

  const empty = parseFriendlyDevice(null);
  assert.equal(empty.deviceName, "Web Browser");
});

test("formatFriendlyIp masks long IPv6 addresses and identifies localhost cleanly", () => {
  assert.equal(formatFriendlyIp("127.0.0.1"), "Local device");
  assert.equal(formatFriendlyIp("::1"), "Local device");
  assert.equal(
    formatFriendlyIp("2409:4081:9b00:6813:0000:0000:0000:0000"),
    "2409:4081:…:0000"
  );
  assert.equal(formatFriendlyIp(""), "Protected network");
});

test("formatFriendlyExpiry displays intuitive day counts", () => {
  const base = new Date("2026-11-28T12:00:00.000Z").getTime();
  assert.equal(
    formatFriendlyExpiry("2026-12-05T12:00:00.000Z", base),
    "Active for 7 more days"
  );
  assert.equal(
    formatFriendlyExpiry("2026-11-29T12:00:00.000Z", base),
    "Active for 1 more day"
  );
});

test("getInitials and formatFriendlyNameSuggestion handle roll-number prefixes gracefully", () => {
  assert.equal(getInitials("3012_SWAYAM GUPTA"), "SG");
  assert.equal(
    formatFriendlyNameSuggestion("3012_SWAYAM GUPTA"),
    "Swayam Gupta"
  );
  assert.equal(formatFriendlyNameSuggestion("Swayam Gupta"), null);
});

test("computeAccountSafetySummary counts completed items accurately", () => {
  const full = computeAccountSafetySummary({
    emailVerified: true,
    hasGoogleLinked: true,
    hasPasswordLinked: false,
    sessionCount: 1,
    displayName: "Swayam Gupta",
  });
  assert.equal(full.completedCount, 4);
  assert.equal(full.headline, "Your account is in great shape");

  const needsWork = computeAccountSafetySummary({
    emailVerified: false,
    hasGoogleLinked: true,
    hasPasswordLinked: false,
    sessionCount: 1,
    displayName: "3012_SWAYAM GUPTA",
  });
  assert.equal(needsWork.completedCount, 2);
});

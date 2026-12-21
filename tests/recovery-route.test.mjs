import test from "node:test";
import assert from "node:assert/strict";
import { isPasswordRecoveryLanding, passwordRecoveryRedirect } from "../src/recovery-route.js";

test("the reset callback lands on a dedicated URL, on the host that requested it", () => {
  assert.equal(passwordRecoveryRedirect("https://mgmfaenza.com/?app=1#account"), "https://mgmfaenza.com/?recovery=1");
  assert.equal(passwordRecoveryRedirect("https://mgm-club.vercel.app/#account"), "https://mgm-club.vercel.app/?recovery=1");
});
test("the recovery marker survives a Supabase auth fragment", () => {
  assert.equal(isPasswordRecoveryLanding("https://mgmfaenza.com/?recovery=1#error_code=otp_expired"), true);
  assert.equal(isPasswordRecoveryLanding("https://mgmfaenza.com/#type=recovery"), true);
  assert.equal(isPasswordRecoveryLanding("https://mgmfaenza.com/#type=signup"), false);
  assert.equal(isPasswordRecoveryLanding("https://mgmfaenza.com/?app=1#home"), false);
});

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const resetView = source.slice(source.indexOf("function renderReset()"), source.indexOf("\n\nfunction renderProfile()"));
function renderResetPage({ userId, recoveryMemberId, passwordRecoveryLanding = true, authReady = true } = {}) {
  const main = { innerHTML: "" };
  const globals = {
    main, renderedView: "", passwordRecoveryLanding, authReady, recoveryMemberId,
    currentUser: userId ? { id: userId } : null,
    document: { querySelector: () => ({ addEventListener() {} }) },
  };
  runInNewContext(resetView + "\nrenderReset();", globals);
  return main.innerHTML;
}
test("a missing or invalid recovery session shows an explanatory screen, not an update form", () => {
  assert.match(renderResetPage(), /Il link non è valido/);
  assert.doesNotMatch(renderResetPage({ userId: "different", recoveryMemberId: "other" }), /id="reset-form"/);
});
test("a confirmed recovery or intentionally opened signed-in password screen shows the update form", () => {
  assert.match(renderResetPage({ userId: "member", recoveryMemberId: "member" }), /id="reset-form"/);
  assert.match(renderResetPage({ userId: "member", passwordRecoveryLanding: false }), /id="reset-form"/);
});

export function passwordRecoveryRedirect(url) {
  const target = new URL("/", url);
  target.searchParams.set("recovery", "1");
  return target.href;
}

export function isPasswordRecoveryLanding(url) {
  const current = new URL(url);
  const fragment = new URLSearchParams(current.hash.slice(1));
  return current.searchParams.get("recovery") === "1" || fragment.get("type") === "recovery";
}

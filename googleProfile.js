export function googleName(user) {
  const identity = user.identities?.find(i => i.provider === "google")?.identity_data;
  const meta = user.user_metadata;
  for (const value of [identity?.full_name, identity?.name, meta?.full_name, meta?.name,
    identity?.given_name, meta?.given_name]) {
    if (typeof value === "string" && value.trim()) {
      return value.trim().replace(/\s+/gu, " ").slice(0, 24).replace(/[\uD800-\uDBFF]$/, "").trim();
    }
  }
  return "";
}

export function googleProfile(user, account, localAlias) {
  const name = googleName(user);
  const alias = [account?.alias, localAlias].find(a => a?.trim() && a !== "Guest") || "Guest";
  return { name, alias, display: alias === "Guest" && name ? name : alias };
}

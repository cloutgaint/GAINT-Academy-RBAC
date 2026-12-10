export function parseNativeLink(raw) {
  if (typeof raw !== "string" || raw.length > 256) return null;
  // No tokens, arbitrary URLs, account identifiers or privileged actions.
  return /^gaintacademy:\/\/(inbox|documents|exams)\/?$/.exec(raw)?.[1] ?? null;
}
export function attachNativeLinks({plugin, authorized, open}) {
  let disposed = false, handle;
  const accept = event => {
    const route = parseNativeLink(event?.url);
    if (!disposed && authorized() && route) open(route);
  };
  const ready = (async () => {
    if (!plugin) return;
    handle = await plugin.addListener("appUrlOpen", accept);
    if (disposed) { await handle.remove(); return; }
    accept(await plugin.getLaunchUrl());
  })();
  ready.catch(() => {});
  return () => { disposed = true; if (handle) Promise.resolve(handle.remove()).catch(() => {}); };
}

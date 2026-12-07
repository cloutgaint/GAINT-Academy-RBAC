// Retry while the application is open, including unreliable browser/native network events.
export function startAutomaticSync({sync, events, document, network, interval = setInterval, cancel = clearInterval, onError = () => {}}) {
  let stopped = false, running = false, nativeHandle, nativeConnected;
  const run = async () => {
    if (stopped || running || document?.hidden) return;
    running = true;
    try { await sync(nativeConnected === undefined ? {} : {online: nativeConnected}); } catch (error) { if (!stopped) onError(error); }
    finally { running = false; }
  };
  for (const name of ["online", "focus", "pageshow"]) events.addEventListener(name, run);
  document?.addEventListener("visibilitychange", run);
  const timer = interval(run, 30000);
  if (network?.addListener) Promise.resolve(network.addListener("networkStatusChange", state => {nativeConnected = state.connected; if (state.connected) run()})).then(handle => {if (stopped) return handle.remove(); nativeHandle = handle}).catch(onError);
  run();
  return () => {
    stopped = true; cancel(timer);
    for (const name of ["online", "focus", "pageshow"]) events.removeEventListener(name, run);
    document?.removeEventListener("visibilitychange", run);
    Promise.resolve(nativeHandle?.remove()).catch(onError);
  };
}

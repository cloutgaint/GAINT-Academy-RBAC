// Retry while the application is open, including unreliable browser/native network events.
import {session} from "./session.js";
import {refreshOfflineToken} from "./offline.js";
export function startAutomaticSync({sync, events, document, network, interval = setInterval, cancel = clearInterval, onError = () => {}}) {
  let stopped = false, running = false, nativeHandle, nativeConnected, timer;
  const run = async () => {
    if (stopped || running || document?.hidden) return;
    running = true;
    try {
      if(session?.reconcileWorkerCredentials) {
        const updated=await session.reconcileWorkerCredentials();
        if(updated)refreshOfflineToken(updated.previous,updated.access);
      }
      await sync(nativeConnected === undefined ? {} : {online: nativeConnected});
    } catch (error) { if (!stopped) onError(error); }
    finally { running = false; }
  };
  for (const name of ["online", "focus", "pageshow"]) events.addEventListener(name, run);
  const pause = () => { if (timer !== undefined) { cancel(timer); timer = undefined; } };
  const visibility = () => {
    if (stopped || document?.hidden) { pause(); return; }
    if (timer === undefined) timer = interval(run, 30000);
    run();
  };
  document?.addEventListener("visibilitychange", visibility);
  if (network?.addListener) Promise.resolve().then(() => {if (!stopped) return network.addListener("networkStatusChange", state => {if (stopped) return; nativeConnected = state.connected; if (state.connected) run()})}).then(handle => {if (stopped) return handle?.remove(); nativeHandle = handle}).catch(error => {if (!stopped) onError(error)});
  visibility();
  return () => {
    stopped = true; pause();
    for (const name of ["online", "focus", "pageshow"]) events.removeEventListener(name, run);
    document?.removeEventListener("visibilitychange", visibility);
    Promise.resolve().then(() => nativeHandle?.remove()).catch(() => {});
  };
}

import {api} from "./api";
import {session} from "./session.js";
import {createPushController} from "./push-controller.js";
let inboxRequested = false;
const push = createPushController({
  plugin: () => globalThis.Capacitor?.getPlatform() === "android" ? globalThis.Capacitor?.Plugins?.PushNotifications : null,
  post: (path, data, guard) => api.post(path, data, {_offlineGuard: guard}), getToken: () => session.getToken(),
  storage: {
    read: async () => (await globalThis.Capacitor?.Plugins?.AcademySession?.readPush())?.value,
    save: value => globalThis.Capacitor?.Plugins?.AcademySession?.savePush({value}),
    clear: () => globalThis.Capacitor?.Plugins?.AcademySession?.clearPush(),
  },
  navigate: () => { inboxRequested = true; window.dispatchEvent(new Event("gaint:notification-open")); },
  received: () => window.dispatchEvent(new Event("gaint:notification-received")),
});
export const startPush = () => push.start();
export const stopPush = () => push.stop();
export const configurePush = user => { inboxRequested = false; push.configure(user); };
export const initializePush = () => push.initialize();
export function consumePushNavigation() { const pending = inboxRequested; inboxRequested = false; return pending; }

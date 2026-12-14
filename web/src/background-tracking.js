const CONTEXTS = new Set(["TRANSPORT", "SCHOOL_HOURS", "FIELD_TRIP"]);

export function createBackgroundTracking(platform = globalThis.Capacitor) {
  const available = () => platform?.isNativePlatform?.() === true && ["android", "ios"].includes(platform?.getPlatform?.()) && !!platform?.Plugins?.AcademyTracking;
  return {
    available,
    async start({ token, user, context, consent }) {
      if (!available()) throw new Error("Background sharing requires the GAINT native app");
      if (consent !== true) throw new Error("Explicit background sharing consent is required");
      if (user?.role !== "Student" || !Number.isSafeInteger(user.id) || !Number.isSafeInteger(user.tenant_id) || !token || !CONTEXTS.has(context)) throw new Error("A valid student session and tracking context are required");
      return platform.Plugins.AcademyTracking.start({ token, studentId: user.id, tenantId: user.tenant_id, context, consent: true });
    },
    async stop() { if (available()) await platform.Plugins.AcademyTracking.stop(); },
    async startVehicle({token,user,vehicleId,consent}) {
      if(!available())throw new Error("Continuous bus tracking requires the GAINT native app");
      if(consent!==true)throw new Error("Explicit device location sharing consent is required");
      if(!["Institution Admin","Campus Admin"].includes(user?.role)||!Number.isSafeInteger(user.id)||!Number.isSafeInteger(user.tenant_id)||!Number.isSafeInteger(vehicleId)||vehicleId<1||typeof token!=="string"||!token)throw new Error("An authorized transport operator and selected vehicle are required");
      return platform.Plugins.AcademyTracking.start({token,operatorId:user.id,tenantId:user.tenant_id,vehicleId,context:"TRANSPORT",consent:true});
    },
    async status() { return available() ? platform.Plugins.AcademyTracking.status() : { active: false, state: "unavailable", reason: "Available in the GAINT native app" }; },
  };
}

export const backgroundTracking = createBackgroundTracking();

import Foundation
import Capacitor
import LocalAuthentication

final class AcademyBiometricContext {
    private static let lock = NSLock()
    private static var value: LAContext?

    static func store(_ context: LAContext?) {
        lock.lock()
        defer { lock.unlock() }
        value = context
    }

    static func current() -> LAContext? {
        lock.lock()
        defer { lock.unlock() }
        return value
    }
}

@objc(AcademyBiometricPlugin)
public class AcademyBiometricPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AcademyBiometricPlugin"
    public let jsName = "AcademyBiometric"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reset", returnType: CAPPluginReturnPromise)
    ]

    @objc public func isAvailable(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        let available = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        let reason: String
        if available {
            reason = "available"
        } else if let failure = error as? LAError {
            switch failure.code {
            case .biometryNotEnrolled: reason = "not-enrolled"
            case .biometryNotAvailable: reason = "no-hardware"
            case .biometryLockout: reason = "lockout-permanent"
            default: reason = "unsupported"
            }
        } else {
            reason = "unknown"
        }
        call.resolve([
            "available": available,
            "reason": reason,
            "fingerprint": context.biometryType == .touchID,
            "strong": true
        ])
    }

    @objc public func authenticate(_ call: CAPPluginCall) {
        let subtitle = call.getString("subtitle") ?? "Confirm your identity to continue"
        guard !subtitle.isEmpty, subtitle.utf8.count <= 160 else {
            call.reject("Fingerprint unlock could not be started", "invalid-options")
            return
        }
        let context = LAContext()
        context.localizedCancelTitle = call.getString("cancelLabel") ?? "Cancel"
        context.evaluatePolicy(
            .deviceOwnerAuthenticationWithBiometrics,
            localizedReason: subtitle
        ) { success, error in
            DispatchQueue.main.async {
                guard success else {
                    AcademyBiometricContext.store(nil)
                    call.reject("Fingerprint unlock failed", Self.errorCode(error))
                    return
                }
                AcademyBiometricContext.store(context)
                call.resolve(["authenticated": true, "method": "biometric"])
            }
        }
    }

    @objc public func reset(_ call: CAPPluginCall) {
        AcademyBiometricContext.store(nil)
        call.resolve()
    }

    private static func errorCode(_ error: Error?) -> String {
        guard let error = error as? LAError else { return "failed" }
        switch error.code {
        case .userCancel, .systemCancel, .appCancel: return "cancelled"
        case .biometryLockout: return "lockout-permanent"
        case .biometryNotEnrolled: return "not-enrolled"
        case .biometryNotAvailable: return "no-hardware"
        case .biometryNotRecognized: return "failed"
        case .authenticationFailed: return "failed"
        default: return "failed"
        }
    }
}

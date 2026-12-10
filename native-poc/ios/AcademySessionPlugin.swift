import Foundation
import Capacitor
import Security
import CryptoKit

@objc(AcademySessionPlugin)
public class AcademySessionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AcademySessionPlugin"
    public let jsName = "AcademySession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configureBiometric", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resetBiometric", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "savePush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readPush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearPush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "encryptOffline", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "decryptOffline", returnType: CAPPluginReturnPromise)
    ]
    private let lock = NSLock()
    private var biometricEnabled: Bool {
        UserDefaults.standard.bool(forKey: "academy.biometric.session")
    }
    private func query(_ account: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "com.gaint.academy.secure.v1",
         kSecAttrAccount as String: account]
    }
    private func check(_ status: OSStatus) throws {
        if status != errSecSuccess { throw NSError(domain: NSOSStatusErrorDomain, code: Int(status)) }
    }
    private func write(_ account: String, _ value: [String: Any]) throws {
        let data = try JSONSerialization.data(withJSONObject: value)
        var q = query(account)
        if account == "session-biometric" {
            q[kSecUseOperationPrompt as String] = "Unlock your encrypted GAINT Academy session"
            if let context = AcademyBiometricContext.current() {
                q[kSecUseAuthenticationContext as String] = context
            }
        }
        let status = SecItemUpdate(q as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if status == errSecItemNotFound {
            var item = q
            item[kSecValueData as String] = data
            if account == "session-biometric" {
                var error: Unmanaged<CFError>?
                guard let control = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, .biometryCurrentSet, &error) else {
                    if let error { throw error.takeRetainedValue() as Error }
                    throw NSError(domain: "AcademySession", code: 4)
                }
                item[kSecAttrAccessControl as String] = control
            } else {
                item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            }
            try check(SecItemAdd(item as CFDictionary, nil))
        } else { try check(status) }
    }
    private func read(_ account: String) throws -> [String: Any] {
        var q = query(account)
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        if account == "session-biometric" {
            q[kSecUseOperationPrompt as String] = "Unlock your encrypted GAINT Academy session"
            if let context = AcademyBiometricContext.current() {
                q[kSecUseAuthenticationContext as String] = context
            }
        }
        var result: CFTypeRef?
        let status = SecItemCopyMatching(q as CFDictionary, &result)
        if status == errSecItemNotFound { return [:] }
        try check(status)
        guard let data = result as? Data,
              let value = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw NSError(domain: "AcademySession", code: 1)
        }
        return value
    }
    private func remove(_ account: String) throws {
        let status = SecItemDelete(query(account) as CFDictionary)
        if status != errSecItemNotFound { try check(status) }
    }
    private func perform(_ call: CAPPluginCall, _ work: () throws -> [String: Any]) {
        lock.lock()
        defer { lock.unlock() }
        do { call.resolve(try work()) }
        catch { call.reject("Secure storage operation failed") }
    }
    @objc public func save(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: Notification.Name("AcademySessionInvalidated"), object: nil)
            self.saveSession(call)
        }
    }
    private func saveSession(_ call: CAPPluginCall) {
        perform(call) {
            guard let token = call.getString("token"), !token.isEmpty, token.utf8.count <= 16384 else {
                throw NSError(domain: "AcademySession", code: 2)
            }
            var value = ["token": token]
            if let refresh = call.getString("refreshToken") {
                guard !refresh.isEmpty, refresh.utf8.count <= 16384 else { throw NSError(domain: "AcademySession", code: 2) }
                value["refreshToken"] = refresh
            }
            try write(biometricEnabled ? "session-biometric" : "session", value)
            try remove(biometricEnabled ? "session" : "session-biometric")
            return [:]
        }
    }
    @objc public func restore(_ call: CAPPluginCall) {
        perform(call) { try read(self.biometricEnabled ? "session-biometric" : "session") }
    }
    @objc public func configureBiometric(_ call: CAPPluginCall) {
        guard let enabled = call.getBool("enabled") else {
            call.reject("Invalid biometric session setting")
            return
        }
        perform(call) {
            if enabled == self.biometricEnabled { return [:] }
            if enabled {
                let session = try read("session")
                if !session.isEmpty {
                    try write("session-biometric", session)
                    try remove("session")
                }
                UserDefaults.standard.set(true, forKey: "academy.biometric.session")
            } else {
                let session = try read("session-biometric")
                if !session.isEmpty {
                    try write("session", session)
                    try remove("session-biometric")
                }
                UserDefaults.standard.set(false, forKey: "academy.biometric.session")
            }
            return [:]
        }
    }
    @objc public func resetBiometric(_ call: CAPPluginCall) {
        perform(call) {
            try remove("session-biometric")
            UserDefaults.standard.set(false, forKey: "academy.biometric.session")
            AcademyBiometricContext.store(nil)
            return [:]
        }
    }
    @objc public func clear(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: Notification.Name("AcademySessionInvalidated"), object: nil)
            self.perform(call) {
                try self.remove("session")
                try self.remove("session-biometric")
                try self.remove("push")
                try self.remove("offline-key")
                UserDefaults.standard.set(false, forKey: "academy.biometric.session")
                return [:]
            }
        }
    }
    @objc public func savePush(_ call: CAPPluginCall) {
        perform(call) {
            guard let value = call.getObject("value"), JSONSerialization.isValidJSONObject(value),
                  try JSONSerialization.data(withJSONObject: value).count <= 2048 else { throw NSError(domain: "AcademySession", code: 2) }
            try write("push", ["value": value])
            return [:]
        }
    }
    @objc public func readPush(_ call: CAPPluginCall) { perform(call) { try read("push") } }
    @objc public func clearPush(_ call: CAPPluginCall) { perform(call) { try remove("push"); return [:] } }
    private func offlineKey(create: Bool) throws -> SymmetricKey {
        let stored = try read("offline-key")
        if let encoded = stored["key"] as? String, let bytes = Data(base64Encoded: encoded), bytes.count == 32 {
            return SymmetricKey(data: bytes)
        }
        guard create, stored.isEmpty else { throw NSError(domain: "AcademySession", code: 3) }
        let key = SymmetricKey(size: .bits256)
        try write("offline-key", ["key": key.withUnsafeBytes { Data($0).base64EncodedString() }])
        return key
    }
    @objc public func encryptOffline(_ call: CAPPluginCall) {
        perform(call) {
            guard let value = call.getString("value"), value.utf8.count <= 2097152,
                  let record = call.getString("record"), record.utf8.count <= 4096 else {
                throw NSError(domain: "AcademySession", code: 2)
            }
            let sealed = try AES.GCM.seal(Data(value.utf8), using: offlineKey(create: true), authenticating: Data(record.utf8))
            guard let combined = sealed.combined else { throw NSError(domain: "AcademySession", code: 3) }
            return ["data": combined.base64EncodedString()]
        }
    }
    @objc public func decryptOffline(_ call: CAPPluginCall) {
        perform(call) {
            guard let value = call.getString("data"), value.utf8.count <= 12582912,
                  let record = call.getString("record"), record.utf8.count <= 4096,
                  let bytes = Data(base64Encoded: value) else { throw NSError(domain: "AcademySession", code: 2) }
            let plain = try AES.GCM.open(AES.GCM.SealedBox(combined: bytes), using: offlineKey(create: false), authenticating: Data(record.utf8))
            guard let decoded = String(data: plain, encoding: .utf8) else { throw NSError(domain: "AcademySession", code: 3) }
            return ["value": decoded]
        }
    }
}

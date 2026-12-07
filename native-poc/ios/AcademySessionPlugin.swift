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
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "savePush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readPush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearPush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "encryptOffline", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "decryptOffline", returnType: CAPPluginReturnPromise)
    ]
    private let lock = NSLock()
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
        let q = query(account)
        let status = SecItemUpdate(q as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if status == errSecItemNotFound {
            var item = q
            item[kSecValueData as String] = data
            item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            try check(SecItemAdd(item as CFDictionary, nil))
        } else { try check(status) }
    }
    private func read(_ account: String) throws -> [String: Any] {
        var q = query(account)
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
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
            try write("session", value)
            return [:]
        }
    }
    @objc public func restore(_ call: CAPPluginCall) { perform(call) { try read("session") } }
    @objc public func clear(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: Notification.Name("AcademySessionInvalidated"), object: nil)
            self.perform(call) { try self.remove("session"); try self.remove("push"); try self.remove("offline-key"); return [:] }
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

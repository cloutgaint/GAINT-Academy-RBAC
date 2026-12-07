import Foundation
import Capacitor
import Security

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
        CAPPluginMethod(name: "clearPush", returnType: CAPPluginReturnPromise)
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
    @objc public func clear(_ call: CAPPluginCall) { perform(call) { try remove("session"); try remove("push"); return [:] } }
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
}

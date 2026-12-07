import Foundation
import CoreLocation
import Capacitor
import UIKit

@objc(AcademyTrackingPlugin)
public class AcademyTrackingPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate, URLSessionTaskDelegate {
    public let identifier = "AcademyTrackingPlugin"
    public let jsName = "AcademyTracking"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]
    private let manager = CLLocationManager()
    private var sessionObserver: NSObjectProtocol?
    deinit { if let observer = sessionObserver { NotificationCenter.default.removeObserver(observer) } }
    private var state = "stopped"
    private var reason = ""
    private var deadline: TimeInterval = 0
    private var expiry: DispatchWorkItem?
    private var latestFix: CLLocation?
    private var pending: CAPPluginCall?
    private var task: URLSessionDataTask?
    private var sessionToken: String?
    private var context = ""
    private var vehicleId = 0
    private var lastSentAt: Double = 0
    private var origin: URL?
    private var lastSent: TimeInterval = -1000
    private var interval: Double = 30
    private var generation = UUID()
    private lazy var network = URLSession(configuration: .ephemeral, delegate: self, delegateQueue: nil)
    public override func load() {
        DispatchQueue.main.async {
            self.sessionObserver = NotificationCenter.default.addObserver(forName: Notification.Name("AcademySessionInvalidated"), object: nil, queue: .main) { [weak self] _ in
                self?.end("Session changed; restart sharing")
            }
            self.manager.delegate = self
            self.manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
            self.manager.distanceFilter = 10
            self.manager.showsBackgroundLocationIndicator = true
        }
    }
    @objc public func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let vehicle = call.getInt("vehicleId") ?? 0
            guard vehicle >= 0, self.state == "stopped", self.pending == nil,
                  UIApplication.shared.applicationState == .active,
                  call.getBool("consent") == true,
                  let token = call.getString("token"), !token.isEmpty,
                  token.utf8.count <= 16384,
                  let tenant = call.getInt("tenantId"), tenant > 0,
                  let student = call.getInt(vehicle > 0 ? "operatorId" : "studentId"), student > 0,
                  let context = call.getString("context"),
                  ["TRANSPORT", "SCHOOL_HOURS", "FIELD_TRIP"].contains(context),
                  vehicle == 0 || context == "TRANSPORT" else {
                call.reject("Invalid tracking session or consent"); return
            }
            guard let raw = Bundle.main.object(forInfoDictionaryKey: "AcademyAPIOrigin") as? String,
                  let url = URL(string: raw), url.scheme == "https", url.host != nil,
                  url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
                  ["", "/"].contains(url.path), !token.contains("\\r"), !token.contains("\\n") else {
                call.reject("Trusted API origin required"); return
            }
            guard self.manager.authorizationStatus == .authorizedAlways else {
                self.manager.requestAlwaysAuthorization()
                call.reject("Allow background location in Settings, then start again"); return
            }
            self.origin = url
            self.sessionToken = token
            self.context = context
            self.vehicleId = vehicle
            self.pending = call
            self.state = "authorizing"
            self.request(vehicle > 0 ? "api/v1/transport/vehicles/\(vehicle)/tracking-policy" : "api/v1/location/tracking-policy", body: nil) { policy in
                guard let policy = policy, policy[vehicle > 0 ? "operator_id" : "student_id"] as? Int == student,
                      vehicle == 0 || policy["vehicle_id"] as? Int == vehicle,
                      policy["tenant_id"] as? Int == tenant,
                      let seconds = policy["max_session_seconds"] as? Int, seconds > 0,
                      let contexts = policy["contexts"] as? [String], contexts.contains(context) else {
                    self.end("Tracking authorization denied"); return
                }
                self.interval = Double(max(30, policy["min_interval_seconds"] as? Int ?? 30))
                self.beginAuthorizedTracking(seconds: seconds)
                if self.state == "sharing" { self.pending?.resolve(["state": "sharing"]); self.pending = nil }
            }
        }
    }
    // Called only after a verified server policy, never directly from JavaScript.
    private func beginAuthorizedTracking(seconds: Int) {
        guard seconds > 0, manager.authorizationStatus == .authorizedAlways,
              (Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String])?.contains("location") == true else {
            end("Background location permission unavailable"); return
        }
        deadline = ProcessInfo.processInfo.systemUptime + Double(min(seconds, vehicleId > 0 ? 14400 : 3600))
        lastSent = -1000
        lastSentAt = 0
        state = "sharing"
        reason = ""
        manager.allowsBackgroundLocationUpdates = true
        manager.startUpdatingLocation()
        let work = DispatchWorkItem { [weak self] in self?.end("Sharing consent expired") }
        expiry = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Double(min(seconds, vehicleId > 0 ? 14400 : 3600)), execute: work)
    }
    private func end(_ message: String) {
        generation = UUID()
        task?.cancel()
        task = nil
        sessionToken = nil
        vehicleId = 0
        expiry?.cancel()
        expiry = nil
        manager.stopUpdatingLocation()
        manager.allowsBackgroundLocationUpdates = false
        latestFix = nil
        deadline = 0
        state = "stopped"
        reason = message
        pending?.reject(message)
        pending = nil
    }
    @objc public func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.end("Stopped by user"); call.resolve() }
    }
    @objc public func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["active": self.state == "sharing", "state": self.state, "reason": self.reason, "vehicleId": self.vehicleId, "mode": self.vehicleId > 0 ? "vehicle" : "student", "lastSentAt": self.lastSentAt]) }
    }
    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if state == "sharing" && manager.authorizationStatus != .authorizedAlways { end("Location permission removed") }
    }
    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard state == "sharing" else { return }
        guard ProcessInfo.processInfo.systemUptime < deadline else { end("Sharing consent expired"); return }
        guard let fix = locations.last, CLLocationCoordinate2DIsValid(fix.coordinate),
              fix.horizontalAccuracy >= 0, fix.horizontalAccuracy <= 100,
              abs(fix.timestamp.timeIntervalSinceNow) <= 30 else { return }
        guard task == nil, ProcessInfo.processInfo.systemUptime - lastSent >= interval else { return }
        lastSent = ProcessInfo.processInfo.systemUptime
        var body: [String: Any] = ["latitude": fix.coordinate.latitude, "longitude": fix.coordinate.longitude, "accuracy": fix.horizontalAccuracy]
        if vehicleId == 0 { body["source"] = "IOS_BACKGROUND"; body["tracking_context"] = context; body["status"] = "ACTIVE" }
        request(vehicleId > 0 ? "api/v1/transport/vehicles/\(vehicleId)/position" : "api/v1/location/update", body: body) { result in
            if result == nil { self.end("Location upload or authorization failed") }
            else { self.lastSentAt = Date().timeIntervalSince1970 * 1000 }
        }
    }
    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        end("Location services unavailable")
    }
    private func request(_ path: String, body: [String: Any]?, completion: @escaping ([String: Any]?) -> Void) {
        guard let origin = origin, let token = sessionToken else { completion(nil); return }
        var request = URLRequest(url: origin.appendingPathComponent(path))
        request.timeoutInterval = 10
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        if let body = body {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        }
        let epoch = generation
        task = network.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self = self, self.generation == epoch else { return }
                self.task = nil
                guard error == nil, let http = response as? HTTPURLResponse,
                      [200, 201].contains(http.statusCode), let data = data, data.count <= 16384,
                      let result = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                    completion(nil); return
                }
                completion(result)
            }
        }
        task?.resume()
    }
    public func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

import Foundation
import CoreLocation
import Capacitor
import UIKit

@objc(AcademyTrackingPlugin)
public class AcademyTrackingPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "AcademyTrackingPlugin"
    public let jsName = "AcademyTracking"
    public let pluginMethods = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]
    private let manager = CLLocationManager()
    private var state = "stopped"
    private var reason = ""
    private var deadline: TimeInterval = 0
    private var expiry: DispatchWorkItem?
    private var latestFix: CLLocation?
    private var pending: CAPPluginCall?
    public override func load() {
        DispatchQueue.main.async {
            self.manager.delegate = self
            self.manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
            self.manager.distanceFilter = 10
            self.manager.showsBackgroundLocationIndicator = true
        }
    }
    @objc public func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.state == "stopped", self.pending == nil,
                  UIApplication.shared.applicationState == .active,
                  call.getBool("consent") == true,
                  let token = call.getString("token"), !token.isEmpty,
                  token.utf8.count <= 16384,
                  let tenant = call.getInt("tenantId"), tenant > 0,
                  let student = call.getInt("studentId"), student > 0,
                  let context = call.getString("context"),
                  ["TRANSPORT", "SCHOOL_HOURS", "FIELD_TRIP"].contains(context) else {
                call.reject("Invalid tracking session or consent"); return
            }
            // Do not collect coordinates until server policy and upload integration
            // are installed. Permission preparation alone is not authorization.
            call.reject("iOS tracking server authorization is not configured")
        }
    }
    // Called only after a verified server policy, never directly from JavaScript.
    private func beginAuthorizedTracking(seconds: Int) {
        guard seconds > 0, manager.authorizationStatus == .authorizedAlways,
              (Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String])?.contains("location") == true else {
            end("Background location permission unavailable"); return
        }
        deadline = ProcessInfo.processInfo.systemUptime + Double(min(seconds, 3600))
        state = "sharing"
        reason = ""
        manager.allowsBackgroundLocationUpdates = true
        manager.startUpdatingLocation()
        let work = DispatchWorkItem { [weak self] in self?.end("Sharing consent expired") }
        expiry = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Double(min(seconds, 3600)), execute: work)
    }
    private func end(_ message: String) {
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
        DispatchQueue.main.async { call.resolve(["active": self.state == "sharing", "state": self.state, "reason": self.reason]) }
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
        latestFix = fix
    }
    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        end("Location services unavailable")
    }
}

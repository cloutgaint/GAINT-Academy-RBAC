import Foundation
import UIKit
import Capacitor
import Razorpay

@objc(AcademyPaymentsPlugin)
public class AcademyPaymentsPlugin: CAPPlugin, CAPBridgedPlugin, RazorpayPaymentCompletionProtocolWithData {
    public let identifier = "AcademyPaymentsPlugin"
    public let jsName = "AcademyPayments"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?
    private var order: String?
    private var checkout: RazorpayCheckout?
    private var observer: NSObjectProtocol?
    public override func load() {
        observer = NotificationCenter.default.addObserver(forName: Notification.Name("AcademySessionInvalidated"), object: nil, queue: .main) { [weak self] _ in
            self?.pending?.reject("Session changed. Refresh payment status.")
            self?.pending = nil
            // Retain the active order until the SDK returns, preventing overlapping checkout.
        }
    }
    deinit { if let observer = observer { NotificationCenter.default.removeObserver(observer) } }
    private func matches(_ value: String, _ pattern: String) -> Bool { value.range(of: pattern, options: .regularExpression) != nil }
    @objc public func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.order == nil, let key = call.getString("key"), self.matches(key, "^rzp_(test|live)_[A-Za-z0-9]+$"),
                  let order = call.getString("order_id"), self.matches(order, "^order_[A-Za-z0-9]+$"),
                  let amount = call.getInt("amount"), amount > 0, call.getString("currency") == "INR",
                  let host = self.bridge?.viewController, host.presentedViewController == nil else {
                call.reject("Invalid order or checkout already active"); return
            }
            self.pending = call
            self.order = order
            let sdk = RazorpayCheckout.initWithKey(key, andDelegateWithData: self)
            self.checkout = sdk
            sdk.open(["order_id": order, "amount": amount, "currency": "INR", "name": "GAINT Academy"], displayController: host)
        }
    }
    public func onPaymentSuccess(_ payment_id: String, andData response: [AnyHashable: Any]?) {
        DispatchQueue.main.async {
            let call = self.pending, expected = self.order
            self.pending = nil; self.order = nil; self.checkout = nil
            guard let call = call else { return }
            guard let order = response?["razorpay_order_id"] as? String, order == expected,
                  let signature = response?["razorpay_signature"] as? String,
                  self.matches(signature, "^[a-fA-F0-9]{64}$"), self.matches(payment_id, "^pay_[A-Za-z0-9]+$") else {
                call.reject("Payment confirmation unavailable. Refresh status."); return
            }
            call.resolve(["payment_id": payment_id, "order_id": order, "signature": signature])
        }
    }
    public func onPaymentError(_ code: Int32, description str: String, andData response: [AnyHashable: Any]?) {
        DispatchQueue.main.async {
            let call = self.pending
            self.pending = nil; self.order = nil; self.checkout = nil
            call?.reject("Checkout interrupted. Refresh payment status before retrying.")
        }
    }
}

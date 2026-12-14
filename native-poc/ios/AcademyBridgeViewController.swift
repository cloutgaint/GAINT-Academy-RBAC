import Capacitor

@objc(AcademyBridgeViewController)
public class AcademyBridgeViewController: CAPBridgeViewController {
    public override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AcademySessionPlugin())
        bridge?.registerPluginInstance(AcademyBiometricPlugin())
        bridge?.registerPluginInstance(AcademyTrackingPlugin())
        bridge?.registerPluginInstance(AcademyDownloadsPlugin())
        bridge?.registerPluginInstance(AcademyPaymentsPlugin())
    }
}

import Capacitor

@objc(AcademyBridgeViewController)
public class AcademyBridgeViewController: CAPBridgeViewController {
    public override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AcademySessionPlugin())
    }
}

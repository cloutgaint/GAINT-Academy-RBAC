import Foundation
import UIKit
import QuickLook
import Capacitor

@objc(AcademyDownloadsPlugin)
public class AcademyDownloadsPlugin: CAPPlugin, CAPBridgedPlugin, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
    public let identifier = "AcademyDownloadsPlugin"
    public let jsName = "AcademyDownloads"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)]
    private var file: URL?
    private var preview: UIViewController?
    private var observer: NSObjectProtocol?
    private let limit = 20 * 1024 * 1024
    private let types = ["pdf":"application/pdf","csv":"text/csv","txt":"text/plain","json":"application/json","png":"image/png","jpg":"image/jpeg","jpeg":"image/jpeg","webp":"image/webp","mp4":"video/mp4","mp3":"audio/mpeg","docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document","xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","pptx":"application/vnd.openxmlformats-officedocument.presentationml.presentation"]
    private var root: URL { FileManager.default.temporaryDirectory.appendingPathComponent("academy-private-downloads", isDirectory: true) }
    public override func load() {
        DispatchQueue.main.async {
            self.cleanup()
            self.observer = NotificationCenter.default.addObserver(forName: Notification.Name("AcademySessionInvalidated"), object: nil, queue: .main) { [weak self] _ in
                self?.preview?.dismiss(animated: false)
                self?.cleanup()
            }
        }
    }
    deinit { if let observer = observer { NotificationCenter.default.removeObserver(observer) } }
    private func cleanup() {
        file = nil
        preview = nil
        try? FileManager.default.removeItem(at: root)
    }
    @objc public func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.preview == nil, let name = call.getString("filename"),
                  !name.isEmpty, name.count <= 180, name == name.trimmingCharacters(in: .whitespacesAndNewlines),
                  !name.hasPrefix("."), !name.contains(".."),
                  name.rangeOfCharacter(from: CharacterSet.controlCharacters.union(CharacterSet(charactersIn: "/\\<>:\"|?*"))) == nil,
                  let mime = call.getString("mimeType"), self.types[(name as NSString).pathExtension.lowercased()] == mime,
                  let encoded = call.getString("base64"), encoded.utf8.count <= ((self.limit + 2) / 3) * 4,
                  let data = Data(base64Encoded: encoded), !data.isEmpty, data.count <= self.limit,
                  let host = self.bridge?.viewController, host.presentedViewController == nil else {
                call.reject("Invalid document or viewer unavailable"); return
            }
            if mime == "application/pdf" && !data.starts(with: [37,80,68,70,45]) { call.reject("Invalid PDF"); return }
            if mime == "image/png" && !data.starts(with: [137,80,78,71,13,10,26,10]) { call.reject("Invalid PNG"); return }
            if mime == "image/jpeg" && !data.starts(with: [255,216,255]) { call.reject("Invalid JPEG"); return }
            if mime.contains("openxmlformats") && !data.starts(with: [80,75,3,4]) { call.reject("Invalid Office document"); return }
            do {
                self.cleanup()
                try FileManager.default.createDirectory(at: self.root, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
                let url = self.root.appendingPathComponent(name)
                try data.write(to: url, options: [.atomic, .completeFileProtection])
                guard call.getString("action") == "share" || QLPreviewController.canPreview(url as NSURL) else { self.cleanup(); call.reject("Unsupported document preview"); return }
                self.file = url
                if call.getString("action") == "share" {
                    let controller = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                    controller.popoverPresentationController?.sourceView = host.view
                    controller.popoverPresentationController?.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
                    controller.completionWithItemsHandler = { [weak self] _, completed, _, error in
                        self?.cleanup()
                        if error != nil { call.reject("Document sharing failed") }
                        else { call.resolve(["opened": true, "shared": completed, "filename": name]) }
                    }
                    self.preview = controller
                    host.present(controller, animated: true)
                } else {
                    let controller = QLPreviewController()
                    controller.dataSource = self
                    controller.delegate = self
                    self.preview = controller
                    host.present(controller, animated: true) { call.resolve(["opened": true, "filename": name]) }
                }
            } catch { self.cleanup(); call.reject("Unable to open private document") }
        }
    }
    public func numberOfPreviewItems(in controller: QLPreviewController) -> Int { file == nil ? 0 : 1 }
    public func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem { (file ?? root) as NSURL }
    public func previewControllerDidDismiss(_ controller: QLPreviewController) { cleanup() }
}

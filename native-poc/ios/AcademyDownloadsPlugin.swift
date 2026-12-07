import Foundation
import UIKit
import QuickLook
import ImageIO
import Capacitor

@objc(AcademyDownloadsPlugin)
public class AcademyDownloadsPlugin: CAPPlugin, CAPBridgedPlugin, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
    public let identifier = "AcademyDownloadsPlugin"
    public let jsName = "AcademyDownloads"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "print", returnType: CAPPluginReturnPromise)]
    private var file: URL?
    private var preview: UIViewController?
    private var observer: NSObjectProtocol?
    private var printer: UIPrintInteractionController?
    private var printGeneration = 0
    private let limit = 20 * 1024 * 1024
    private let types = ["zip":"application/zip","pdf":"application/pdf","csv":"text/csv","txt":"text/plain","json":"application/json","png":"image/png","jpg":"image/jpeg","jpeg":"image/jpeg","webp":"image/webp","mp4":"video/mp4","mp3":"audio/mpeg","docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document","xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","pptx":"application/vnd.openxmlformats-officedocument.presentationml.presentation"]
    private var root: URL { FileManager.default.temporaryDirectory.appendingPathComponent("academy-private-downloads", isDirectory: true) }
    public override func load() {
        DispatchQueue.main.async {
            self.cleanup()
            self.observer = NotificationCenter.default.addObserver(forName: Notification.Name("AcademySessionInvalidated"), object: nil, queue: .main) { [weak self] _ in
                self?.preview?.dismiss(animated: false)
                self?.printGeneration += 1
                self?.printer?.dismiss(animated: false)
                self?.printer?.printFormatter = nil
                self?.printer = nil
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
            guard self.preview == nil, self.printer == nil, ["open", "share"].contains(call.getString("action") ?? "open"), let name = call.getString("filename"),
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
            if mime == "application/zip" && !data.starts(with: [80,75,3,4]) { call.reject("Invalid ZIP archive"); return }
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
                    controller.completionWithItemsHandler = { [weak self, weak controller] _, completed, _, error in
                        guard let self = self, self.preview === controller else { call.reject("Document session changed"); return }
                        self.cleanup()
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
                    host.present(controller, animated: true) { [weak self, weak controller] in
                        guard let self = self, self.preview === controller else { call.reject("Document session changed"); return }
                        call.resolve(["opened": true, "filename": name])
                    }
                }
            } catch { self.cleanup(); call.reject("Unable to open private document") }
        }
    }
    private func escaped(_ value: String) -> String {
        value.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;").replacingOccurrences(of: "\"", with: "&quot;").replacingOccurrences(of: "'", with: "&#39;")
    }
    @objc public func print(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.printer == nil, self.preview == nil, UIPrintInteractionController.isPrintingAvailable,
                  let title = call.getString("title"), title.count <= 180,
                  let text = call.getString("text"), !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.count <= 200000,
                  let host = self.bridge?.viewController, host.presentedViewController == nil else {
                call.reject("Printable content or native print dialog unavailable"); return
            }
            var imageHTML = ""
            if let image = call.getString("imageBase64") {
                guard image.utf8.count <= 2 * 1024 * 1024, let data = Data(base64Encoded: image), data.starts(with: [137,80,78,71,13,10,26,10]),
                      let source = CGImageSourceCreateWithData(data as CFData, nil),
                      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any],
                      let width = properties[kCGImagePropertyPixelWidth as String] as? Int,
                      let height = properties[kCGImagePropertyPixelHeight as String] as? Int,
                      width > 0, height > 0, width <= 2048, height <= 2048 else {
                    call.reject("Invalid printable PNG"); return
                }
                // Re-encoding validated bytes excludes attribute delimiters in caller input.
                imageHTML = "<img width='180' height='180' alt='Identity QR' src='data:image/png;base64,\(data.base64EncodedString())'>"
            }
            let html = "<!doctype html><html><head><meta charset='utf-8'><meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'\"><style>body{font:14px sans-serif;color:#111}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><h1>\(self.escaped(title))</h1><pre>\(self.escaped(text))</pre>\(imageHTML)</body></html>"
            let controller = UIPrintInteractionController.shared
            let info = UIPrintInfo(dictionary: nil)
            info.jobName = title; info.outputType = .general
            controller.printInfo = info
            controller.printFormatter = UIMarkupTextPrintFormatter(markupText: html)
            self.printGeneration += 1
            let expectedPrint = self.printGeneration
            self.printer = controller
            let completion: UIPrintInteractionController.CompletionHandler = { [weak self] controller, _, _ in
                guard let self = self, self.printGeneration == expectedPrint else { return }
                controller.printFormatter = nil
                self.printer = nil
            }
            let shown: Bool
            if UIDevice.current.userInterfaceIdiom == .pad {
                shown = controller.present(from: CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1), in: host.view, animated: true, completionHandler: completion)
            } else {
                shown = controller.present(animated: true, completionHandler: completion)
            }
            if shown { call.resolve(["printDialogShown": true]) }
            else { controller.printFormatter = nil; self.printer = nil; call.reject("Unable to show the print dialog") }
        }
    }
    public func numberOfPreviewItems(in controller: QLPreviewController) -> Int { file == nil ? 0 : 1 }
    public func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem { (file ?? root) as NSURL }
    public func previewControllerDidDismiss(_ controller: QLPreviewController) {
        if preview === controller { cleanup() }
    }
}

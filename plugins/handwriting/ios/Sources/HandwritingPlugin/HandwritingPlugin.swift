import Foundation
import UIKit
import Vision
import Capacitor

/// Native helpers for the 墨记 web app:
///  - recognize: on-device handwriting → text with Apple Vision (works offline)
///  - shareFile: write a file to a temp folder and open the iOS share sheet
@objc(HandwritingPlugin)
public class HandwritingPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HandwritingPlugin"
    public let jsName = "Handwriting"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "recognize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareFile", returnType: CAPPluginReturnPromise)
    ]

    @objc func recognize(_ call: CAPPluginCall) {
        guard let b64 = call.getString("image"),
              let data = Data(base64Encoded: b64),
              let image = UIImage(data: data),
              let cgImage = image.cgImage else {
            call.reject("图片数据无效")
            return
        }
        let languages = (call.getArray("languages") as? [String]) ?? ["zh-Hans", "en-US"]

        DispatchQueue.global(qos: .userInitiated).async {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.revision = VNRecognizeTextRequestRevision3
            request.usesLanguageCorrection = true
            request.recognitionLanguages = languages

            let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
            do {
                try handler.perform([request])
            } catch {
                call.reject("识别失败：\(error.localizedDescription)")
                return
            }

            // Vision gives boxes in normalized coords, origin bottom-left.
            var items: [(box: CGRect, text: String)] = []
            for obs in request.results ?? [] {
                if let best = obs.topCandidates(1).first {
                    items.append((obs.boundingBox, best.string))
                }
            }
            call.resolve(["text": HandwritingPlugin.joinLines(items)])
        }
    }

    /// Group recognized fragments into rows (top → bottom), each row left → right.
    static func joinLines(_ items: [(box: CGRect, text: String)]) -> String {
        let sorted = items.sorted { $0.box.midY > $1.box.midY }
        var rows: [[(box: CGRect, text: String)]] = []
        for item in sorted {
            if var last = rows.last, let ref = last.first,
               abs(ref.box.midY - item.box.midY) < min(ref.box.height, item.box.height) * 0.5 {
                last.append(item)
                rows[rows.count - 1] = last
            } else {
                rows.append([item])
            }
        }
        return rows.map { row in
            row.sorted { $0.box.minX < $1.box.minX }.map { $0.text }.reduce("") { acc, next in
                if acc.isEmpty { return next }
                let needsSpace = !(isCJK(acc.last) || isCJK(next.first))
                return acc + (needsSpace ? " " : "") + next
            }
        }.joined(separator: "\n")
    }

    static func isCJK(_ ch: Character?) -> Bool {
        guard let ch = ch, let scalar = ch.unicodeScalars.first else { return false }
        switch scalar.value {
        case 0x3000...0x303F, 0x3400...0x4DBF, 0x4E00...0x9FFF, 0xFF00...0xFFEF: return true
        default: return false
        }
    }

    @objc func shareFile(_ call: CAPPluginCall) {
        guard let b64 = call.getString("data"), let data = Data(base64Encoded: b64) else {
            call.reject("文件数据无效")
            return
        }
        let rawName = call.getString("filename") ?? "export.png"
        let filename = rawName.replacingOccurrences(of: "/", with: "-")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(filename)
        do {
            try data.write(to: url, options: .atomic)
        } catch {
            call.reject("无法写入文件：\(error.localizedDescription)")
            return
        }

        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else {
                call.reject("无法打开分享面板")
                return
            }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            // iPad needs an anchor for the popover
            if let pop = sheet.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.maxX - 60, y: 60, width: 1, height: 1)
                pop.permittedArrowDirections = [.up]
            }
            sheet.completionWithItemsHandler = { _, completed, _, _ in
                call.resolve(["completed": completed])
            }
            vc.present(sheet, animated: true)
        }
    }
}

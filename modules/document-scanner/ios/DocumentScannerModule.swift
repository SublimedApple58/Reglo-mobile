import ExpoModulesCore
import UIKit
import Vision
import VisionKit

/// REG-850 — scansione dei documenti e lettura sul telefono, senza rete.
///
/// - `scanAsync`: la fotocamera documenti di sistema (VisionKit): l'allievo
///   inquadra, iOS ritaglia e raddrizza ogni pagina (fronte, retro). Le pagine
///   si salvano come JPEG nella cache dell'app.
/// - `recognizeAsync`: Apple Vision su un'immagine: righe di testo (dall'alto
///   in basso) e valori dei codici a barre (Code 39 della tessera sanitaria).
public class DocumentScannerModule: Module {
  private var pendingScan: Promise?
  private var scanDelegate: ScanDelegate?

  public func definition() -> ModuleDefinition {
    Name("DocumentScanner")

    Function("isAvailable") { () -> Bool in
      VNDocumentCameraViewController.isSupported
    }

    AsyncFunction("scanAsync") { (options: ScanOptions, promise: Promise) in
      guard VNDocumentCameraViewController.isSupported else {
        promise.reject("E_UNSUPPORTED", "Scanner non disponibile su questo dispositivo")
        return
      }
      guard self.pendingScan == nil else {
        promise.reject("E_BUSY", "Una scansione è già aperta")
        return
      }
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("E_NO_VIEW", "Nessuna schermata da cui aprire lo scanner")
        return
      }
      self.pendingScan = promise
      let controller = VNDocumentCameraViewController()
      let delegate = ScanDelegate(maxPages: options.maxPages) { [weak self] result in
        controller.dismiss(animated: true)
        self?.finishScan(result)
      }
      self.scanDelegate = delegate
      controller.delegate = delegate
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)

    AsyncFunction("recognizeAsync") { (uri: URL, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          promise.resolve(try Self.recognize(uri: uri))
        } catch {
          promise.reject("E_RECOGNIZE", error.localizedDescription)
        }
      }
    }
  }

  private func finishScan(_ result: Result<[String: Any], Error>) {
    guard let promise = pendingScan else { return }
    pendingScan = nil
    scanDelegate = nil
    switch result {
    case .success(let value): promise.resolve(value)
    case .failure(let error): promise.reject("E_SCAN", error.localizedDescription)
    }
  }

  private static func recognize(uri: URL) throws -> [String: Any] {
    guard let image = UIImage(contentsOfFile: uri.path), let cgImage = image.cgImage else {
      throw NSError(domain: "DocumentScanner", code: 1, userInfo: [NSLocalizedDescriptionKey: "Immagine non leggibile"])
    }
    let text = VNRecognizeTextRequest()
    text.recognitionLevel = .accurate
    text.recognitionLanguages = ["it-IT", "en-US"]
    // Niente correzione linguistica: MRZ e codici non sono parole.
    text.usesLanguageCorrection = false

    let barcodes = VNDetectBarcodesRequest()
    barcodes.symbologies = [.code39, .code39Checksum, .code128, .pdf417, .qr, .dataMatrix]

    let handler = VNImageRequestHandler(cgImage: cgImage, orientation: Self.orientation(image.imageOrientation))
    try handler.perform([text, barcodes])

    // Dall'alto in basso, poi da sinistra a destra (Vision ha l'origine in basso).
    let observations = (text.results ?? []).sorted {
      let dy = $0.boundingBox.midY - $1.boundingBox.midY
      if abs(dy) > 0.01 { return dy > 0 }
      return $0.boundingBox.minX < $1.boundingBox.minX
    }
    let lines = observations.compactMap { $0.topCandidates(1).first?.string }
    let codes = (barcodes.results ?? []).compactMap { $0.payloadStringValue }
    return ["lines": lines, "barcodes": codes]
  }

  private static func orientation(_ o: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch o {
    case .up: return .up
    case .down: return .down
    case .left: return .left
    case .right: return .right
    case .upMirrored: return .upMirrored
    case .downMirrored: return .downMirrored
    case .leftMirrored: return .leftMirrored
    case .rightMirrored: return .rightMirrored
    @unknown default: return .up
    }
  }
}

struct ScanOptions: Record {
  @Field var maxPages: Int = 2
}

private final class ScanDelegate: NSObject, VNDocumentCameraViewControllerDelegate {
  private let maxPages: Int
  private let done: (Result<[String: Any], Error>) -> Void

  init(maxPages: Int, done: @escaping (Result<[String: Any], Error>) -> Void) {
    self.maxPages = maxPages
    self.done = done
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
    do {
      let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("document-scans", isDirectory: true)
      try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
      var pages: [[String: Any]] = []
      for index in 0..<min(scan.pageCount, max(maxPages, 1)) {
        let image = scan.imageOfPage(at: index)
        guard let data = image.jpegData(compressionQuality: 0.9) else { continue }
        let url = dir.appendingPathComponent("\(UUID().uuidString).jpg")
        try data.write(to: url, options: .completeFileProtection)
        pages.append(["uri": url.absoluteString, "width": image.size.width * image.scale, "height": image.size.height * image.scale])
      }
      done(.success(["cancelled": false, "pages": pages]))
    } catch {
      done(.failure(error))
    }
  }

  func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
    done(.success(["cancelled": true, "pages": []]))
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
    done(.failure(error))
  }
}

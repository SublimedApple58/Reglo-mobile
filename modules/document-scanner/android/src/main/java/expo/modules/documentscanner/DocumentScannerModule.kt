package expo.modules.documentscanner

import android.app.Activity
import android.graphics.Rect
import android.net.Uri
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/**
 * REG-850 — scansione dei documenti e lettura sul telefono, senza rete.
 *
 * - `scanAsync`: ML Kit Document Scanner (ritaglia e raddrizza, niente galleria).
 * - `recognizeAsync`: ML Kit con i modelli dentro l'app: righe di testo
 *   (dall'alto in basso) e valori dei codici a barre (Code 39 della tessera).
 */
class DocumentScannerModule : Module() {
  private var pendingScan: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("DocumentScanner")

    Function("isAvailable") { true }

    AsyncFunction("scanAsync") { options: ScanOptions, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("E_NO_VIEW", "Nessuna schermata da cui aprire lo scanner", null)
        return@AsyncFunction
      }
      if (pendingScan != null) {
        promise.reject("E_BUSY", "Una scansione è già aperta", null)
        return@AsyncFunction
      }
      val scannerOptions = GmsDocumentScannerOptions.Builder()
        .setGalleryImportAllowed(false)
        .setPageLimit(options.maxPages.coerceIn(1, 10))
        .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
        .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_BASE)
        .build()
      GmsDocumentScanning.getClient(scannerOptions)
        .getStartScanIntent(activity)
        .addOnSuccessListener { sender ->
          pendingScan = promise
          try {
            activity.startIntentSenderForResult(sender, REQUEST_CODE, null, 0, 0, 0)
          } catch (e: Exception) {
            pendingScan = null
            promise.reject("E_SCAN", e.message, e)
          }
        }
        .addOnFailureListener { e -> promise.reject("E_UNSUPPORTED", e.message, e) }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      val promise = pendingScan ?: return@OnActivityResult
      pendingScan = null
      if (payload.resultCode != Activity.RESULT_OK) {
        promise.resolve(mapOf("cancelled" to true, "pages" to emptyList<Any>()))
        return@OnActivityResult
      }
      val result = GmsDocumentScanningResult.fromActivityResultIntent(payload.data)
      val pages = result?.pages.orEmpty().map { mapOf("uri" to it.imageUri.toString()) }
      promise.resolve(mapOf("cancelled" to false, "pages" to pages))
    }

    AsyncFunction("recognizeAsync") { uri: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_RECOGNIZE", "Contesto non disponibile", null)
        return@AsyncFunction
      }
      val image = try {
        InputImage.fromFilePath(context, Uri.parse(uri))
      } catch (e: Exception) {
        promise.reject("E_RECOGNIZE", "Immagine non leggibile", e)
        return@AsyncFunction
      }
      val textRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      val barcodeScanner = BarcodeScanning.getClient(
        BarcodeScannerOptions.Builder()
          .setBarcodeFormats(
            Barcode.FORMAT_CODE_39,
            Barcode.FORMAT_CODE_128,
            Barcode.FORMAT_PDF417,
            Barcode.FORMAT_QR_CODE,
            Barcode.FORMAT_DATA_MATRIX,
          )
          .build(),
      )
      textRecognizer.process(image)
        .addOnSuccessListener { text ->
          // Dall'alto in basso, poi da sinistra a destra.
          val lines = text.textBlocks
            .flatMap { it.lines }
            .sortedWith(compareBy({ it.boundingBox?.top ?: 0 }, { it.boundingBox?.left ?: 0 }))
            .let { sortByRows(it.map { line -> line.boundingBox to line.text }) }
          barcodeScanner.process(image)
            .addOnSuccessListener { codes ->
              promise.resolve(mapOf("lines" to lines, "barcodes" to codes.mapNotNull { it.rawValue }))
            }
            .addOnFailureListener {
              // Senza codici a barre il testo basta lo stesso.
              promise.resolve(mapOf("lines" to lines, "barcodes" to emptyList<String>()))
            }
            .addOnCompleteListener {
              textRecognizer.close()
              barcodeScanner.close()
            }
        }
        .addOnFailureListener { e ->
          textRecognizer.close()
          barcodeScanner.close()
          promise.reject("E_RECOGNIZE", e.message, e)
        }
    }
  }

  /** Righe alla stessa altezza (entro metà altezza) restano in ordine da sinistra. */
  private fun sortByRows(items: List<Pair<Rect?, String>>): List<String> {
    if (items.isEmpty()) return emptyList()
    val rows = mutableListOf<MutableList<Pair<Rect?, String>>>()
    for (item in items) {
      val box = item.first
      val row = rows.lastOrNull()
      val rowBox = row?.firstOrNull()?.first
      if (row != null && box != null && rowBox != null &&
        kotlin.math.abs(box.centerY() - rowBox.centerY()) < rowBox.height() / 2
      ) {
        row.add(item)
      } else {
        rows.add(mutableListOf(item))
      }
    }
    return rows.flatMap { row -> row.sortedBy { it.first?.left ?: 0 }.map { it.second } }
  }

  companion object {
    private const val REQUEST_CODE = 8501
  }
}

class ScanOptions : Record {
  @Field val maxPages: Int = 2
}

import ExpoModulesCore
import UIKit

/// Tab bar istruttore (iOS 26): il «+» staccato è una tab `role="search"` per la
/// posizione di sistema, ma il tocco non deve aprire una schermata. Sopra il suo
/// pulsante nella UITabBar si posa un UIButton trasparente che apre un UIMenu
/// nativo (vetro, nasce dal pulsante). Le voci arrivano da JS; la scelta torna
/// come evento `onSelect`.
public class TabMenuModule: Module {
  private var identifier: String?
  private var items: [[String: Any]] = []
  private weak var overlay: UIButton?
  private var timer: Timer?

  public func definition() -> ModuleDefinition {
    Name("TabMenu")
    Events("onSelect")

    Function("isAvailable") { () -> Bool in true }

    AsyncFunction("attach") { (identifier: String, items: [[String: Any]]) in
      self.identifier = identifier
      self.items = items
      self.refresh(rebuild: true)
      self.startWatching()
    }.runOnQueue(.main)

    AsyncFunction("detach") {
      self.timer?.invalidate()
      self.timer = nil
      self.overlay?.removeFromSuperview()
      self.overlay = nil
      self.identifier = nil
    }.runOnQueue(.main)
  }

  /// UIKit può ricreare i pulsanti della barra (rotazione, barra rimpicciolita,
  /// tab cambiate): si ricontrolla che il pulsante sia ancora al suo posto.
  private func startWatching() {
    if timer != nil { return }
    timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
      self?.refresh(rebuild: false)
    }
  }

  private func refresh(rebuild: Bool) {
    guard let identifier = identifier else { return }
    if let o = overlay, !rebuild, receivesTouches(o) { return }
    guard let host = findTabButton(identifier) else { return }
    let button = overlay ?? UIButton(type: .custom)
    // Stesso posto (es. menu aperto sopra il «+»): niente da rifare, il menu aperto resta.
    if button.superview === host && !rebuild { return }
    if button.superview !== host {
      button.removeFromSuperview()
      button.frame = host.bounds
      button.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      button.backgroundColor = .clear
      button.showsMenuAsPrimaryAction = true
      if #available(iOS 16.0, *) { button.preferredMenuElementOrder = .fixed }
      host.addSubview(button)
    }
    button.isAccessibilityElement = true
    button.accessibilityLabel = host.accessibilityLabel ?? "Nuovo"
    button.accessibilityTraits = .button
    button.menu = buildMenu()
    overlay = button
  }

  private func buildMenu() -> UIMenu {
    var groups: [[UIMenuElement]] = [[]]
    for item in items {
      guard let id = item["id"] as? String, let title = item["title"] as? String else { continue }
      let image = menuImage(item)
      let action = UIAction(title: title, image: image) { [weak self] _ in
        self?.sendEvent("onSelect", ["id": id])
      }
      groups[groups.count - 1].append(action)
      if (item["separatorAfter"] as? Bool) == true { groups.append([]) }
    }
    let sections = groups.filter { !$0.isEmpty }.map { UIMenu(title: "", options: .displayInline, children: $0) }
    return UIMenu(title: "", children: sections)
  }

  /// Piano 010: icona disegnata da noi (PNG base64 `image`, scala `imageScale`).
  /// `imageTemplate` (default) la colora come il testo di sistema; `false` tiene i
  /// colori del PNG. Senza `image`, il simbolo di sistema.
  private func menuImage(_ item: [String: Any]) -> UIImage? {
    if let b64 = item["image"] as? String, let data = Data(base64Encoded: b64) {
      let scale = (item["imageScale"] as? Double).map { CGFloat($0) } ?? 3
      let template = (item["imageTemplate"] as? Bool) ?? true
      if let img = UIImage(data: data, scale: scale) {
        return img.withRenderingMode(template ? .alwaysTemplate : .alwaysOriginal)
      }
    }
    return (item["symbol"] as? String).flatMap { UIImage(systemName: $0) }
  }

  /// Il pulsante del menu prende davvero il tocco al centro del «+» (è in finestra,
  /// visibile, e nessun'altra vista gli sta sopra).
  private func receivesTouches(_ view: UIView) -> Bool {
    guard let window = view.window, !view.isHidden, view.bounds.width > 0 else { return false }
    let center = view.convert(CGPoint(x: view.bounds.midX, y: view.bounds.midY), to: window)
    guard let hit = window.hitTest(center, with: nil) else { return false }
    return hit === view || hit.isDescendant(of: view)
  }

  private func findTabButton(_ identifier: String) -> UIView? {
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
    // Piano 010: il «+» può essere anche una vista React Native (barra nostra, testID `tab-nuovo`).
    for window in windows {
      let rnHits = descendants(of: window, where: { $0.accessibilityIdentifier == identifier && $0 !== self.overlay && !($0.superview is UITabBar) })
      if let v = rnHits.first(where: { !$0.isHidden && $0.bounds.width > 0 && !self.inTabBar($0) }) { return v }
      for bar in descendants(of: window, where: { $0 is UITabBar }) {
        // UIKit può tenere più copie del pulsante della tab (una nascosta): si prende
        // quella che riceve il tocco al suo centro.
        let candidates = descendants(of: bar, where: { $0.accessibilityIdentifier == identifier && $0 !== self.overlay })
        if let visible = candidates.first(where: { c in
          guard let w = c.window, !c.isHidden, c.alpha > 0.01, c.bounds.width > 0 else { return false }
          let p = c.convert(CGPoint(x: c.bounds.midX, y: c.bounds.midY), to: w)
          guard let hit = w.hitTest(p, with: nil) else { return false }
          return hit === c || hit.isDescendant(of: c) || (self.overlay.map { hit === $0 } ?? false)
        }) {
          return visible
        }
      }
    }
    return nil
  }

  private func inTabBar(_ view: UIView) -> Bool {
    var v: UIView? = view.superview
    while let s = v { if s is UITabBar { return true }; v = s.superview }
    return false
  }

  private func descendants(of view: UIView, where test: (UIView) -> Bool) -> [UIView] {
    var out: [UIView] = []
    var stack: [UIView] = [view]
    while let v = stack.popLast() {
      if test(v) { out.append(v) }
      stack.append(contentsOf: v.subviews)
    }
    return out
  }
}

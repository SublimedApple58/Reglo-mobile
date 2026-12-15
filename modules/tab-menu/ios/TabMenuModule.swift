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
    if let o = overlay, o.window != nil, !rebuild { return }
    guard let host = findTabButton(identifier) else { return }
    let button = overlay ?? UIButton(type: .custom)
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
      let image = (item["symbol"] as? String).flatMap { UIImage(systemName: $0) }
      let action = UIAction(title: title, image: image) { [weak self] _ in
        self?.sendEvent("onSelect", ["id": id])
      }
      groups[groups.count - 1].append(action)
      if (item["separatorAfter"] as? Bool) == true { groups.append([]) }
    }
    let sections = groups.filter { !$0.isEmpty }.map { UIMenu(title: "", options: .displayInline, children: $0) }
    return UIMenu(title: "", children: sections)
  }

  private func findTabButton(_ identifier: String) -> UIView? {
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
    for window in windows {
      for bar in descendants(of: window, where: { $0 is UITabBar }) {
        if let hit = descendants(of: bar, where: { $0.accessibilityIdentifier == identifier && !($0 is UIButton && $0 === self.overlay) }).first {
          return hit
        }
      }
    }
    return nil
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

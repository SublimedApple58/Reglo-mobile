import ExpoModulesCore
import UIKit

/// Tab bar istruttore (iOS 26): il «+» staccato è una tab `role="search"` per la
/// posizione di sistema, ma il tocco non deve aprire una schermata. Sopra il suo
/// pulsante nella UITabBar si posa un UIButton trasparente che apre un UIMenu
/// nativo (vetro, nasce dal pulsante). Le voci arrivano da JS; la scelta torna
/// come evento `onSelect`.
public class TabMenuModule: Module {
  private var identifier: String?
  /// Tab dell'Agenda (`tabBarItemTestID`): una voce scelta altrove ci passa subito, in nativo.
  private var homeIdentifier: String?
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

    /// Binari dal 16/12/2026: con la tab dell'Agenda nota, la voce scelta da un'altra
    /// tab cambia tab già in nativo (come un tocco sulla tab), senza aspettare JS.
    Function("setHomeTab") { (identifier: String) in
      self.homeIdentifier = identifier
    }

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
    timer = Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { [weak self] _ in
      self?.refresh(rebuild: false)
    }
  }

  private func refresh(rebuild: Bool) {
    guard let identifier = identifier else { return }
    // UIKit riusa i pulsanti della barra quando le tab cambiano (anche il «+» che compare
    // e sparisce): il pulsante del menu va bene solo se sta ancora sul «+», altrimenti
    // si apriva il menu da un'altra voce e il «+» non rispondeva più.
    let onPlus = overlay?.superview.map { isPlusButton($0, identifier) } ?? false
    if let o = overlay, !rebuild, onPlus, receivesTouches(o) { return }
    guard let host = findTabButton(identifier) else {
      // Il «+» non c'è (tab nascosta fuori dall'Agenda): via il pulsante, mai su un'altra voce.
      if !onPlus {
        overlay?.removeFromSuperview()
        overlay = nil
      }
      return
    }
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
        let switched = self?.selectHomeTab() ?? false
        self?.sendEvent("onSelect", ["id": id, "switched": switched])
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

  /// Porta la barra sulla tab dell'Agenda come farebbe un tocco sulla sua voce: stessa
  /// strada del delegato (react-native-screens avvisa JS da `shouldSelect`), così il cambio
  /// è immediato e JS si allinea con l'evento di sempre. true = tab cambiata qui.
  private func selectHomeTab() -> Bool {
    guard let homeId = homeIdentifier, let tbc = findTabBarController(),
          let vc = tbc.viewControllers?.first(where: { $0.tabBarItem.accessibilityIdentifier == homeId })
    else { return false }
    if tbc.selectedViewController === vc { return false }
    let allowed = tbc.delegate?.tabBarController?(tbc, shouldSelect: vc) ?? true
    guard allowed else { return false }
    tbc.selectedViewController = vc
    tbc.delegate?.tabBarController?(tbc, didSelect: vc)
    return true
  }

  private func findTabBarController() -> UITabBarController? {
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
    for window in windows {
      var stack: [UIViewController] = window.rootViewController.map { [$0] } ?? []
      while let vc = stack.popLast() {
        if let tbc = vc as? UITabBarController { return tbc }
        stack.append(contentsOf: vc.children)
        if let p = vc.presentedViewController { stack.append(p) }
      }
    }
    return nil
  }

  /// Il pulsante del menu prende davvero il tocco al centro del «+» (è in finestra,
  /// visibile, e nessun'altra vista gli sta sopra).
  private func receivesTouches(_ view: UIView) -> Bool {
    guard let window = view.window, !view.isHidden, view.bounds.width > 0 else { return false }
    let center = view.convert(CGPoint(x: view.bounds.midX, y: view.bounds.midY), to: window)
    guard let hit = window.hitTest(center, with: nil) else { return false }
    return hit === view || hit.isDescendant(of: view)
  }

  /// Il pulsante del «+» nella barra, trovato senza contare sull'identificativo del pulsante.
  /// Il 16/12/2026 il «+» «non faceva nulla» a mano ma andava con Maestro: l'identificativo della
  /// voce (`tabBarItem`) c'è sempre, ma UIKit non sempre lo copia sul `_UITabButton` (lo trovava
  /// solo a volte, es. con l'accessibilità accesa da Maestro). Ordine:
  /// 1. la voce della tab (`tabBarItem` con l'identificativo) → la sua vista;
  /// 2. i pulsanti della zona staccata della barra (`_UITabBarAuxiliaryView`, dove iOS mette la tab
  ///    `role="search"`): il «+» pieno (62) e la sua copia della barra rimpicciolita (48);
  /// 3. il vecchio modo, per identificativo.
  /// Fra questi vince quello davvero a schermo (nessun antenato nascosto) che prende il tocco.
  private func plusCandidates(_ identifier: String) -> [UIView] {
    var out: [UIView] = []
    func add(_ v: UIView?) {
      guard let v = v, v !== overlay, !out.contains(where: { $0 === v }) else { return }
      out.append(v)
    }
    if let tbc = findTabBarController(),
       let item = tbc.viewControllers?.first(where: { $0.tabBarItem.accessibilityIdentifier == identifier })?.tabBarItem,
       item.responds(to: NSSelectorFromString("view")) {
      add(item.value(forKey: "view") as? UIView)
    }
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
    for window in windows {
      for bar in descendants(of: window, where: { $0 is UITabBar }) {
        let aux = descendants(of: bar, where: { String(describing: type(of: $0)).contains("Auxiliary") })
        for host in aux {
          for b in descendants(of: host, where: { String(describing: type(of: $0)).contains("TabButton") }) { add(b) }
        }
        for b in descendants(of: bar, where: { $0.accessibilityIdentifier == identifier }) { add(b) }
      }
    }
    return out
  }

  /// A schermo davvero: in finestra, con misura, e nessun antenato nascosto o trasparente
  /// (la copia del «+» della barra rimpicciolita sta in un contenitore nascosto finché non serve).
  private func onScreen(_ view: UIView) -> Bool {
    guard view.window != nil, view.bounds.width > 0 else { return false }
    var v: UIView? = view
    while let c = v {
      if c.isHidden || c.alpha <= 0.01 { return false }
      v = c.superview
    }
    return true
  }

  private func findTabButton(_ identifier: String) -> UIView? {
    for c in plusCandidates(identifier) where onScreen(c) {
      guard let w = c.window else { continue }
      let p = c.convert(CGPoint(x: c.bounds.midX, y: c.bounds.midY), to: w)
      guard let hit = w.hitTest(p, with: nil) else { continue }
      if hit === c || hit.isDescendant(of: c) || (overlay.map { hit === $0 } ?? false) { return c }
    }
    return nil
  }

  /// La vista è (ancora) uno dei pulsanti del «+».
  private func isPlusButton(_ view: UIView, _ identifier: String) -> Bool {
    return plusCandidates(identifier).contains { $0 === view } && onScreen(view)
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

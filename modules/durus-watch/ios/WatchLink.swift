import Foundation
import WatchConnectivity

/*
  Holds the one WCSession. A message that comes before JavaScript listens is
  written to disk and handed over when it does, in the order it came.
*/
final class WatchLink: NSObject, WCSessionDelegate {
  static let shared = WatchLink()

  private static let inboxKey = "durus-watch.inbox"
  private static let most = 1000

  private let lock = NSRecursiveLock()
  private var listener: (owner: ObjectIdentifier, take: (String) -> Void)?
  /* The last context JavaScript gave, until the watch app is there to take it. */
  private var context: String?
  /* Messages given before the session was ready. */
  private var outbox: [String] = []
  private var started = false

  var supported: Bool { WCSession.isSupported() }

  func start() {
    lock.lock()
    defer { lock.unlock() }
    guard supported, !started else { return }
    started = true
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func state() -> [String: Bool] {
    guard supported else { return ["supported": false, "activated": false, "paired": false, "installed": false] }
    start()
    let s = WCSession.default
    let on = s.activationState == .activated
    return ["supported": true, "activated": on, "paired": on && s.isPaired, "installed": on && s.isWatchAppInstalled]
  }

  private var ready: Bool {
    let s = WCSession.default
    return s.activationState == .activated && s.isPaired && s.isWatchAppInstalled
  }

  // MARK: To the watch

  func updateContext(_ json: String) -> Bool {
    guard supported else { return false }
    start()
    lock.lock()
    defer { lock.unlock() }
    context = json
    return pushContext()
  }

  private func pushContext() -> Bool {
    guard let json = context, ready else { return false }
    do {
      try WCSession.default.updateApplicationContext(["json": json])
      context = nil
      return true
    } catch {
      return false
    }
  }

  func send(_ json: String) -> Bool {
    guard supported else { return false }
    start()
    lock.lock()
    defer { lock.unlock() }
    if ready {
      WCSession.default.transferUserInfo(["json": json])
      return true
    }
    /* Still starting: kept for a moment. Started with no watch app: there is nobody to send to. */
    guard WCSession.default.activationState != .activated, outbox.count < Self.most else { return false }
    outbox.append(json)
    return true
  }

  private func flush() {
    lock.lock()
    defer { lock.unlock() }
    _ = pushContext()
    guard ready else { return }
    outbox.forEach { WCSession.default.transferUserInfo(["json": $0]) }
    outbox = []
  }

  // MARK: From the watch

  func listen(_ owner: ObjectIdentifier, _ take: @escaping (String) -> Void) {
    start()
    lock.lock()
    defer { lock.unlock() }
    listener = (owner, take)
    let waiting = UserDefaults.standard.stringArray(forKey: Self.inboxKey) ?? []
    UserDefaults.standard.removeObject(forKey: Self.inboxKey)
    waiting.forEach(take)
  }

  /* Only the one listening may stop: after a reload the new one starts before the old one ends. */
  func unlisten(_ owner: ObjectIdentifier) {
    lock.lock()
    defer { lock.unlock() }
    if listener?.owner == owner { listener = nil }
  }

  private func receive(_ message: [String: Any]) {
    guard let json = message["json"] as? String else { return }
    lock.lock()
    defer { lock.unlock() }
    if let listener {
      listener.take(json)
      return
    }
    let waiting = (UserDefaults.standard.stringArray(forKey: Self.inboxKey) ?? []) + [json]
    UserDefaults.standard.set(Array(waiting.suffix(Self.most)), forKey: Self.inboxKey)
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    flush()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    flush()
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  /* Another watch was put on: start again with it. */
  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    receive(applicationContext)
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    receive(userInfo)
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    receive(message)
  }
}

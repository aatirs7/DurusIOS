import WatchConnectivity
import WatchKit

/*
  The line to the iPhone. Every message is one JSON text under "json".

  Counts go by transferUserInfo, which the system keeps until it is delivered.
  A count stays on the watch until the phone names its id, and is sent again
  until then; the phone adds each id once. The reading place goes as the
  application context, where only the newest matters.
*/
@MainActor
final class Phone: NSObject {
  static let shared = Phone()

  private var tried: [String: Date] = [:]
  private var waking: [WKWatchConnectivityRefreshBackgroundTask] = []
  private var session: WCSession { .default }

  func start() {
    guard WCSession.isSupported() else { return }
    session.delegate = self
    session.activate()
  }

  private struct Counts: Codable { var t = "counts"; let items: [DhikrCount] }
  private struct Read: Codable { var t = "read"; let surah: Int; let ayah: Int; let at: Double }

  private func text<T: Encodable>(_ value: T) -> String? {
    (try? JSONEncoder().encode(value)).flatMap { String(data: $0, encoding: .utf8) }
  }

  func sendAll() {
    sendCounts()
    sendPlace()
  }

  func sendCounts() {
    guard session.activationState == .activated else { return }
    /* What the system is still carrying is not sent twice. */
    let carried = Set(session.outstandingUserInfoTransfers.flatMap { transfer -> [String] in
      guard let json = transfer.userInfo["json"] as? String,
        let counts = try? JSONDecoder().decode(Counts.self, from: Data(json.utf8))
      else { return [] }
      return counts.items.map(\.id)
    })
    let due = Store.shared.pending.filter { run in
      !carried.contains(run.id) && (tried[run.id].map { Date.now.timeIntervalSince($0) > 60 } ?? true)
    }
    for start in stride(from: 0, to: due.count, by: 200) {
      let items = Array(due[start..<min(start + 200, due.count)])
      guard let json = text(Counts(items: items)) else { continue }
      session.transferUserInfo(["json": json])
      for run in items { tried[run.id] = .now }
    }
  }

  func sendPlace() {
    guard session.activationState == .activated, let p = Store.shared.place,
      let json = text(Read(surah: p.surah, ayah: p.ayah, at: p.at))
    else { return }
    try? session.updateApplicationContext(["json": json])
  }

  private func take(_ message: [String: Any]) {
    if let json = message["json"] as? String { Store.shared.take(json) }
    sendCounts()
    rest()
  }

  /* Woken by the system for a message: stay awake until it has all come. */
  func hold(_ task: WKWatchConnectivityRefreshBackgroundTask) {
    waking.append(task)
    rest()
  }

  private func rest() {
    guard session.activationState == .activated, !session.hasContentPending else { return }
    waking.forEach { $0.setTaskCompletedWithSnapshot(false) }
    waking = []
  }
}

extension Phone: WCSessionDelegate {
  nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    let last = session.receivedApplicationContext
    Task { @MainActor in
      if !last.isEmpty { self.take(last) }
      self.sendAll()
      self.rest()
    }
  }

  nonisolated func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
    Task { @MainActor in self.take(context) }
  }

  nonisolated func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    Task { @MainActor in self.take(userInfo) }
  }
}

final class AppDelegate: NSObject, WKApplicationDelegate {
  func applicationDidFinishLaunching() {
    Phone.shared.start()
  }

  func handle(_ backgroundTasks: Set<WKRefreshBackgroundTask>) {
    for task in backgroundTasks {
      if let task = task as? WKWatchConnectivityRefreshBackgroundTask {
        Phone.shared.hold(task)
      } else {
        task.setTaskCompletedWithSnapshot(false)
      }
    }
  }
}

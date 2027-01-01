import SwiftUI
import WidgetKit

/* A run of taps. Once sealed it never changes, so its id stands for exactly that many. */
struct DhikrCount: Codable, Equatable {
  let id: String
  let day: String
  var n: Int
  var at: Double
}

/* Where reading stopped, and when. The later of the watch's and the phone's wins. */
struct ReadPlace: Codable, Equatable {
  let surah: Int
  let ayah: Int
  let at: Double
}

/* What the phone sends, always whole (src/watch/payload.ts). Anything missing leaves what is here alone. */
struct Snapshot: Decodable {
  struct Dhikr: Codable { let day: String; let total: Int }
  let read: ReadPlace?
  let dhikr: Dhikr?
  /* Ids of counts the phone has added and saved. They are already in `dhikr.total`. */
  let acks: [String]?
  let prayers: Prayers?
}

func nowMs() -> Double { (Date.now.timeIntervalSince1970 * 1000).rounded() }

/* YYYY-MM-DD in the watch's time zone, with Western digits whatever the watch's language. */
func dayKey(_ date: Date = .now) -> String {
  var calendar = Calendar(identifier: .gregorian)
  calendar.timeZone = .current
  let c = calendar.dateComponents([.year, .month, .day], from: date)
  return String(format: "%04d-%02d-%02d", locale: Locale(identifier: "en_US_POSIX"), c.year ?? 0, c.month ?? 0, c.day ?? 0)
}

/* Everything the watch keeps: the place, the counts not yet on the phone, and the prayer times. */
@MainActor
final class Store: ObservableObject {
  static let shared = Store()

  @Published private(set) var place: ReadPlace?
  @Published private(set) var prayers: Prayers?
  /* The run being tapped now. */
  @Published private(set) var open: DhikrCount?
  /* Sealed runs the phone has not said it has. */
  @Published private(set) var pending: [DhikrCount] = []
  @Published private(set) var phone: Snapshot.Dhikr?

  private let disk = UserDefaults.standard
  private var sealing: Task<Void, Never>?

  private init() {
    place = load("place")
    phone = load("phone")
    pending = load("pending") ?? []
    open = load("open")
    prayers = Prayers.saved()
    /* Closed between the two saves in seal(): the run is already in pending. */
    if let id = open?.id, pending.contains(where: { $0.id == id }) { open = nil }
    seal()
  }

  private func load<T: Decodable>(_ key: String) -> T? {
    disk.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
  }

  private func save<T: Encodable>(_ value: T?, _ key: String) {
    if let value, let data = try? JSONEncoder().encode(value) { disk.set(data, forKey: key) } else { disk.removeObject(forKey: key) }
  }

  /* MARK: Dhikr */

  /* The phone's total for the day, and what it does not have yet. */
  func total(on day: String) -> Int {
    let known = phone?.day == day ? phone?.total ?? 0 : 0
    return pending.filter { $0.day == day }.reduce(known) { $0 + $1.n } + (open?.day == day ? open?.n ?? 0 : 0)
  }

  /* Saved on every tap, so none is lost if the watch stops here. */
  func count() {
    let day = dayKey()
    if let open, open.day != day { seal() }
    var run = open ?? DhikrCount(id: UUID().uuidString, day: day, n: 0, at: 0)
    run.n += 1
    run.at = nowMs()
    open = run
    save(run, "open")
    sealing?.cancel()
    sealing = Task { [weak self] in
      try? await Task.sleep(for: .seconds(2))
      guard !Task.isCancelled else { return }
      self?.seal()
      Phone.shared.sendCounts()
    }
  }

  func seal() {
    guard let run = open else { return }
    pending.append(run)
    save(pending, "pending")
    open = nil
    save(open, "open")
  }

  /* MARK: Reading */

  func read(surah: Int, ayah: Int) {
    if place?.surah == surah, place?.ayah == ayah { return }
    place = ReadPlace(surah: surah, ayah: ayah, at: nowMs())
    save(place, "place")
  }

  /* MARK: From the phone */

  func take(_ json: String) {
    guard let s = try? JSONDecoder().decode(Snapshot.self, from: Data(json.utf8)) else { return }
    /* The total and the ids in it are taken together, so nothing shows twice. */
    if let acks = s.acks, !acks.isEmpty {
      let had = Set(acks)
      pending.removeAll { had.contains($0.id) }
      save(pending, "pending")
    }
    if let dhikr = s.dhikr {
      phone = dhikr
      save(dhikr, "phone")
    }
    if let read = s.read, read.at > (place?.at ?? 0), (1...114).contains(read.surah) {
      place = read
      save(read, "place")
    }
    if let sent = s.prayers, sent != prayers {
      prayers = sent
      sent.save()
      WidgetCenter.shared.reloadAllTimelines()
    }
  }

  #if targetEnvironment(simulator)
  /* Stand-in data for pictures (Samples.swift). */
  func sample(place: ReadPlace?, prayers: Prayers?, total: Int) {
    self.place = place
    self.prayers = prayers
    phone = Snapshot.Dhikr(day: dayKey(), total: total)
    pending = []
    open = nil
  }
  #endif
}

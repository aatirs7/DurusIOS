#if targetEnvironment(simulator)
import SwiftUI

/*
  Only in the simulator: launch arguments that open a screen with stand-in
  data, for the pictures the watch check takes. Not in the app people get.

    -screen home|list|read|dhikr|prayer|faces|measure   -sample YES
    -surah 2 -ayah 282 -skip 10   -count 32
*/
@MainActor
enum Samples {
  private static let args = UserDefaults.standard
  private static var screen: String { args.string(forKey: "screen") ?? "" }

  private static func number(_ key: String, _ other: Int) -> Int {
    args.object(forKey: key) == nil ? other : args.integer(forKey: key)
  }

  private static var prayers: Prayers {
    let midnight = Calendar.current.startOfDay(for: .now)
    let minutes: [Double] = [358, 735, 885, 1030, 1112]
    let days = (-1..<30).map { k -> PrayerDay in
      let day = Calendar.current.date(byAdding: .day, value: k, to: midnight)!
      return PrayerDay(d: dayKey(day), t: minutes.map { (day.timeIntervalSince1970 + $0 * 60) * 1000 })
    }
    return Prayers(place: "Chicago", days: days)
  }

  /* Fills the store, and says which page to open. */
  static func start() -> [Page] {
    if args.bool(forKey: "sample") {
      Store.shared.sample(place: ReadPlace(surah: 2, ayah: 255, at: 1), prayers: prayers, total: 340 + number("count", 0))
    }
    return screen == "list" ? [.surahs] : screen == "prayer" ? [.prayer] : []
  }

  /* Pages that need more than a place to open at. */
  static var view: AnyView? {
    switch screen {
    case "read":
      return page(ReaderView(surah: number("surah", 1), start: number("ayah", 1), skip: number("skip", 0)))
    case "dhikr":
      return page(DhikrView(sitting: number("count", 0)).onAppear { _ = start() })
    case "faces":
      let next = prayers.next(after: .now)
      return page(
        VStack(spacing: 10) {
          HStack(spacing: 10) {
            NextPrayerFace(next: next, family: .accessoryCircular).frame(width: 46, height: 46).clipShape(Circle())
            NextPrayerFace(next: nil, family: .accessoryCircular).frame(width: 46, height: 46).clipShape(Circle())
          }
          NextPrayerFace(next: next, family: .accessoryRectangular).frame(width: 160, height: 64).border(.gray.opacity(0.3))
          NextPrayerFace(next: next, family: .accessoryInline)
        }
      )
    case "measure":
      return page(MeasureView())
    default:
      return nil
    }
  }

  private static func page(_ view: some View) -> AnyView {
    AnyView(NavigationStack { view.navigationBarTitleDisplayMode(.inline) })
  }
}

/* Sets every ayah for this watch and checks that the lines are the ayah again, and that every word fits. */
private struct MeasureView: View {
  @State private var said = "Measuring"

  var body: some View {
    GeometryReader { box in
      Text(said).font(.caption2).task(id: box.size.width) {
        guard box.size.width > 0 else { return }
        let setting = Setting(screen: box.size.width)
        said = await Task.detached { await measure(setting) }.value
        print(said)
      }
    }
  }

  private func measure(_ setting: Setting) async -> String {
    let began = Date.now
    var known: [String: Setting.Reach] = [:]
    var broken = 0
    var over = 0
    var all = 0
    var opened = 0
    for n in 1...114 {
      let surah = await Quran.surah(n)
      for ayah in surah.ayahs {
        let lines = setting.lines(ayah, &known)
        if lines.map(\.text).joined(separator: " ") != ayah { broken += 1 }
        for line in lines {
          all += 1
          if line.extra > 0 { opened += 1 }
          if setting.measure(line.text).width > setting.width + 0.5 { over += 1 }
        }
      }
    }
    return "MEASURED size \(setting.size) width \(setting.width) over \(over) broken \(broken) lines \(all) opened \(opened) seconds \(Date.now.timeIntervalSince(began))"
  }
}
#endif

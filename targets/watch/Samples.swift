#if targetEnvironment(simulator)
import CoreText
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
    var widths: [String: CGFloat] = [:]
    var broken = 0
    var over = 0
    var widest: CGFloat = 0
    /* How far the marks stand above and below the line, in the letters' size. */
    var reach: [String: (CGFloat, CGFloat)] = [:]
    for n in 1...114 {
      let surah = await Quran.surah(n)
      for (i, ayah) in surah.ayahs.enumerated() {
        let lines = setting.lines(ayah, &widths)
        if lines.joined(separator: " ") != ayah { broken += 1 }
        for line in lines {
          let w = setting.measure(line)
          widest = max(widest, w)
          if w > setting.width { over += 1; print("over \(n):\(i + 1) \(w)") }
          let font = CTFontCreateWithName(Setting.face as CFString, setting.size, nil)
          let run = NSAttributedString(string: line, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
          let ink = CTLineGetBoundsWithOptions(CTLineCreateWithAttributedString(run), .useGlyphPathBounds)
          guard ink.maxY.isFinite, ink.minY.isFinite else { continue }
          let had = reach["\(n):\(i + 1)"] ?? (0, 0)
          reach["\(n):\(i + 1)"] = (max(had.0, ink.maxY), min(had.1, ink.minY))
        }
      }
    }
    let high = reach.sorted { $0.value.0 > $1.value.0 }.prefix(5).map { "\($0.key) \(String(format: "%.2f", $0.value.0 / setting.size))" }
    let low = reach.sorted { $0.value.1 < $1.value.1 }.prefix(5).map { "\($0.key) \(String(format: "%.2f", $0.value.1 / setting.size))" }
    return "MEASURED size \(setting.size) width \(setting.width) widest \(widest) over \(over) broken \(broken) high \(high) low \(low) seconds \(Date.now.timeIntervalSince(began))"
  }
}
#endif

import SwiftUI
import WidgetKit

/*
  The prayer times the iPhone sent, and how the next one looks on the watch
  face. The watch never works out a time itself.

  This file is in targets/watch and targets/watch-widget, the same in both
  (src/watch/native.test.ts checks). Change them together.
*/

let appGroup = "group.com.elysiumventures.durus"

/* One day's five times, in milliseconds. Double, because Int is 32 bits on many watches. */
struct PrayerDay: Codable, Equatable {
  let d: String
  let t: [Double]
}

struct NextPrayer: Equatable {
  let index: Int
  let at: Date
  /* When the prayer before it began. */
  let from: Date
  let day: PrayerDay

  var name: String { Prayers.names[index] }
}

struct Prayers: Codable, Equatable {
  let place: String
  let days: [PrayerDay]

  static let names = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]
  private static let key = "prayers"

  static func saved() -> Prayers? {
    guard let data = UserDefaults(suiteName: appGroup)?.data(forKey: key) else { return nil }
    return try? JSONDecoder().decode(Prayers.self, from: data)
  }

  func save() {
    UserDefaults(suiteName: appGroup)?.set(try? JSONEncoder().encode(self), forKey: Self.key)
  }

  /* The first prayer after `now`, or nothing once the days sent have run out. */
  func next(after now: Date) -> NextPrayer? {
    var from: Date?
    for day in days where day.t.count == 5 {
      for (index, ms) in day.t.enumerated() {
        let at = Date(timeIntervalSince1970: ms / 1000)
        if at > now {
          return NextPrayer(index: index, at: at, from: from ?? min(now, at.addingTimeInterval(-6 * 3600)), day: day)
        }
        from = at
      }
    }
    return nil
  }
}

func clock(_ date: Date) -> String {
  date.formatted(date: .omitted, time: .shortened)
}

/* "3:14", with no AM or PM, for the small round places on a watch face. */
func shortClock(_ date: Date) -> String {
  let format = DateFormatter()
  format.dateFormat = (DateFormatter.dateFormat(fromTemplate: "jmm", options: 0, locale: .current) ?? "h:mm")
    .replacingOccurrences(of: "a", with: "")
    .trimmingCharacters(in: .whitespaces)
  return format.string(from: date)
}

/* The next prayer on the watch face, in each of its four shapes. */
struct NextPrayerFace: View {
  let next: NextPrayer?
  let family: WidgetFamily

  var body: some View {
    switch family {
    case .accessoryInline:
      if let next { Text("\(next.name) \(clock(next.at))") } else { Text("Open Durus") }
    case .accessoryRectangular:
      if let next {
        VStack(spacing: 1) {
          Text(next.name).font(.headline).widgetAccentable()
          Text(clock(next.at)).font(.body)
          Text(timerInterval: next.from...next.at, countsDown: true)
            .font(.caption)
            .monospacedDigit()
            .foregroundStyle(.secondary)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
      } else {
        Text("Open Durus on your iPhone").font(.caption).multilineTextAlignment(.center)
      }
    case .accessoryCorner:
      Text(next.map { shortClock($0.at) } ?? "Durus")
        .font(.system(size: 20, weight: .medium))
        .minimumScaleFactor(0.6)
        .widgetCurvesContent()
        .widgetLabel { Text(next?.name ?? "Open Durus") }
    default:
      ZStack {
        AccessoryWidgetBackground()
        if let next {
          VStack(spacing: 0) {
            Text(next.name).font(.system(size: 11, weight: .medium)).widgetAccentable()
            Text(shortClock(next.at)).font(.system(size: 16, weight: .semibold))
          }
          .lineLimit(1)
          .minimumScaleFactor(0.6)
          .padding(.horizontal, 4)
        } else {
          Text("Durus").font(.system(size: 12, weight: .medium)).minimumScaleFactor(0.6).padding(4)
        }
      }
    }
  }
}

import SwiftUI
import WidgetKit

/* The next prayer on the watch face, read from what the watch app last saved. */

struct NextPrayerEntry: TimelineEntry {
  let date: Date
  let next: NextPrayer?
}

struct NextPrayerProvider: TimelineProvider {
  /* Ten days of five prayers. Asked for again when they run out, and whenever the phone sends new times. */
  private let most = 50

  private func entry(_ date: Date) -> NextPrayerEntry {
    NextPrayerEntry(date: date, next: Prayers.saved()?.next(after: date))
  }

  func placeholder(in context: Context) -> NextPrayerEntry { entry(.now) }

  func getSnapshot(in context: Context, completion: @escaping (NextPrayerEntry) -> Void) { completion(entry(.now)) }

  func getTimeline(in context: Context, completion: @escaping (Timeline<NextPrayerEntry>) -> Void) {
    guard let prayers = Prayers.saved() else {
      completion(Timeline(entries: [NextPrayerEntry(date: .now, next: nil)], policy: .after(.now.addingTimeInterval(6 * 3600))))
      return
    }
    var entries: [NextPrayerEntry] = []
    var date = Date.now
    while entries.count < most {
      let next = prayers.next(after: date)
      entries.append(NextPrayerEntry(date: date, next: next))
      guard let next else { break }
      date = next.at
    }
    completion(Timeline(entries: entries, policy: entries.last?.next == nil ? .after(date.addingTimeInterval(6 * 3600)) : .atEnd))
  }
}

struct NextPrayerEntryView: View {
  @Environment(\.widgetFamily) private var family
  let entry: NextPrayerEntry

  var body: some View {
    NextPrayerFace(next: entry.next, family: family)
      .containerBackground(.clear, for: .widget)
      .widgetURL(URL(string: "durus-watch://prayer"))
  }
}

@main
struct NextPrayerComplication: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "NextPrayer", provider: NextPrayerProvider()) { NextPrayerEntryView(entry: $0) }
      .configurationDisplayName("Next prayer")
      .description("The next prayer and its time.")
      .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
  }
}

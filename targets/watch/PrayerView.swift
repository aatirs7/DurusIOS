import SwiftUI

/* The next prayer with its countdown, and the day's five times. */
struct PrayerView: View {
  @EnvironmentObject private var store: Store

  var body: some View {
    TimelineView(.everyMinute) { now in
      if let prayers = store.prayers, let next = prayers.next(after: now.date) {
        GeometryReader { box in
          ScrollView {
            day(prayers, next, box.size.width / 184)
              .frame(maxWidth: .infinity, minHeight: box.size.height)
          }
        }
      } else {
        Text("Open Durus on your iPhone. Your prayer times will come here.")
          .font(.body)
          .foregroundStyle(Ink.inkSoft)
          .multilineTextAlignment(.center)
          .padding(.horizontal, 10)
          .frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .background(Ink.paper.ignoresSafeArea())
    .navigationTitle("Prayer")
    .navigationBarTitleDisplayMode(.inline)
  }

  /* `k` grows the letters with the watch. */
  private func day(_ prayers: Prayers, _ next: NextPrayer, _ k: CGFloat) -> some View {
    VStack(spacing: 0) {
      Text(next.name).font(.system(size: 17 * k, weight: .semibold)).foregroundStyle(Ink.saffron)
      Text(timerInterval: next.from...next.at, countsDown: true)
        .font(.system(size: 30 * k, weight: .light))
        .monospacedDigit()
        .multilineTextAlignment(.center)
        .foregroundStyle(Ink.ink)
        .padding(.bottom, 4 * k)
      ForEach(0..<5, id: \.self) { i in
        HStack(spacing: 12 * k) {
          Text(Prayers.names[i]).frame(maxWidth: .infinity, alignment: .trailing)
          Text(clock(Date(timeIntervalSince1970: next.day.t[i] / 1000))).monospacedDigit().frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(.system(size: 15 * k, weight: i == next.index ? .semibold : .regular))
        .foregroundStyle(i == next.index ? Ink.lapis : Ink.inkSoft)
        .padding(.vertical, 1)
      }
      if !prayers.place.isEmpty {
        Text(prayers.place).font(.caption2).foregroundStyle(Ink.inkSoft).lineLimit(1).padding(.top, 6 * k)
      }
    }
  }
}

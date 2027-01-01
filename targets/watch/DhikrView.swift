import SwiftUI
import WatchKit

/* Tap anywhere to count. The large number is this sitting, the small one the day. */
struct DhikrView: View {
  @EnvironmentObject private var store: Store
  @State var sitting = 0

  var body: some View {
    GeometryReader { box in
      VStack(spacing: 2) {
        Text(String(sitting))
          .font(.system(size: box.size.width * 0.42, weight: .light))
          .monospacedDigit()
          .lineLimit(1)
          .minimumScaleFactor(0.4)
          .foregroundStyle(Ink.ink)
        Text("Today \(String(store.total(on: dayKey())))")
          .font(.body)
          .foregroundStyle(Ink.inkSoft)
      }
      .padding(.horizontal, 8)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
    .background(Ink.paper.ignoresSafeArea())
    .contentShape(Rectangle())
    .onTapGesture(perform: count)
    .navigationTitle("Dhikr")
    .navigationBarTitleDisplayMode(.inline)
    .accessibilityElement(children: .combine)
    .accessibilityAddTraits(.isButton)
    .accessibilityHint("Counts one")
    .accessibilityAction(.default, count)
    .onDisappear {
      store.seal()
      Phone.shared.sendCounts()
    }
  }

  private func count() {
    sitting += 1
    store.count()
    /* Stronger at 33 and at 100, and at the same places in every hundred after. */
    let mark = sitting % 100 == 33 || sitting % 100 == 0
    WKInterfaceDevice.current().play(mark ? .success : .click)
  }
}

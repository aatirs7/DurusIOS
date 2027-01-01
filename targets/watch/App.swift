import SwiftUI

/* Three things only: read, count dhikr, see the next prayer. */
enum Page: Hashable {
  case surahs
  case surah(Int, Int)
  case dhikr
  case prayer
}

@main
struct DurusWatchApp: App {
  @WKApplicationDelegateAdaptor(AppDelegate.self) private var delegate
  @Environment(\.scenePhase) private var phase
  @ObservedObject private var store = Store.shared
  @State private var path: [Page] = []

  var body: some Scene {
    WindowGroup {
      root
        .environmentObject(store)
        .tint(Ink.lapis)
        .onOpenURL { _ in path = [.prayer] }
    }
    .onChange(of: phase) { _, now in
      if now != .active { store.seal() }
      Phone.shared.sendAll()
    }
  }

  @ViewBuilder private var root: some View {
    #if targetEnvironment(simulator)
    if let view = Samples.view { view } else { pages.onAppear { path = Samples.start() } }
    #else
    pages
    #endif
  }

  private var pages: some View {
    NavigationStack(path: $path) {
      HomeView()
        .navigationDestination(for: Page.self) { page in
          switch page {
          case .surahs: SurahListView()
          case .surah(let surah, let ayah): ReaderView(surah: surah, start: ayah)
          case .dhikr: DhikrView()
          case .prayer: PrayerView()
          }
        }
    }
  }
}

struct HomeView: View {
  @EnvironmentObject private var store: Store

  var body: some View {
    TimelineView(.everyMinute) { now in
      VStack(spacing: 6) {
        row("Read", store.place.map { "\(Quran.surahs[$0.surah - 1].en) \($0.ayah)" } ?? "The Quran", .surahs)
        row("Dhikr", "\(store.total(on: dayKey(now.date))) today", .dhikr)
        row("Prayer", store.prayers?.next(after: now.date).map { "\($0.name) \(clock($0.at))" } ?? "From your iPhone", .prayer)
      }
    }
    .padding(.horizontal, 4)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(Ink.paper.ignoresSafeArea())
    .navigationTitle("Durus")
    .navigationBarTitleDisplayMode(.inline)
  }

  private func row(_ title: String, _ line: String, _ page: Page) -> some View {
    NavigationLink(value: page) {
      VStack(spacing: 0) {
        Text(title).font(.headline).foregroundStyle(Ink.ink)
        Text(line).font(.caption2).foregroundStyle(Ink.inkSoft).lineLimit(1).minimumScaleFactor(0.8)
      }
      .padding(.horizontal, 10)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(Ink.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
    .buttonStyle(.plain)
  }
}

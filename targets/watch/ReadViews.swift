import SwiftUI

struct SurahListView: View {
  @EnvironmentObject private var store: Store

  var body: some View {
    List {
      if let place = store.place {
        NavigationLink(value: Page.surah(place.surah, place.ayah)) {
          VStack(spacing: 2) {
            Text("Continue").font(.headline).foregroundStyle(Ink.lapis)
            Text("\(Quran.surahs[place.surah - 1].en) \(place.ayah)").font(.caption).foregroundStyle(Ink.inkSoft)
          }
          .frame(maxWidth: .infinity)
        }
        .listRowBackground(card)
      }
      ForEach(Quran.surahs) { surah in
        NavigationLink(value: Page.surah(surah.n, 1)) {
          VStack(spacing: 2) {
            Text(surah.ar).font(.system(size: 21)).foregroundStyle(Ink.ink)
            Text("\(surah.n). \(surah.en)").font(.caption).foregroundStyle(Ink.inkSoft)
          }
          .lineLimit(1)
          .minimumScaleFactor(0.7)
          .frame(maxWidth: .infinity)
          .padding(.vertical, 4)
        }
        .listRowBackground(card)
      }
    }
    .scrollContentBackground(.hidden)
    .background(Ink.paper.ignoresSafeArea())
    .navigationTitle("Read")
    .navigationBarTitleDisplayMode(.inline)
  }

  private var card: some View {
    RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Ink.surface)
  }
}

/*
  One surah, ayah after ayah. The crown scrolls it.

  Every row's height is known before it is shown, so the surah opens at exactly
  the ayah asked for (a lazy stack guesses, and lands several ayahs off). Only
  the rows near the screen are drawn.
*/
struct ReaderView: View {
  @EnvironmentObject private var store: Store
  let surah: Int
  let start: Int
  /* Lines left out of the first ayah shown, for pictures of the middle of a long one. */
  var skip = 0

  @State private var page: SetSurah?
  @State private var top: Int?

  var body: some View {
    GeometryReader { box in
      Group {
        if let page {
          ScrollView {
            VStack(spacing: 0) {
              ForEach(1...page.ayahs.count, id: \.self) { ayah in
                row(page, ayah)
              }
            }
            .scrollTargetLayout()
          }
          .scrollPosition(id: $top, anchor: .top)
          .onChange(of: top) { _, ayah in
            if let ayah { store.read(surah: surah, ayah: ayah) }
          }
          .mask { foot }
        } else {
          ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
        }
      }
      .task(id: box.size.width) {
        guard box.size.width > 0 else { return }
        let at = min(max(1, top ?? start), Quran.surahs[surah - 1].ayahs)
        let set = await SetSurah.make(surah, Setting(screen: box.size.width), skip: skip, at: at)
        guard !Task.isCancelled else { return }
        top = at
        page = set
        store.read(surah: surah, ayah: at)
      }
    }
    .background(Ink.paper.ignoresSafeArea())
    .navigationTitle(Quran.surahs[surah - 1].en)
    .navigationBarTitleDisplayMode(.inline)
    .onDisappear { Phone.shared.sendPlace() }
  }

  /* Lines fade out above the round corners, which would cut their ends. */
  private var foot: some View {
    VStack(spacing: 0) {
      Color.black.ignoresSafeArea(edges: .top)
      LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom).frame(height: 14)
    }
  }

  private func row(_ page: SetSurah, _ ayah: Int) -> some View {
    let near = top ?? start
    return VStack(spacing: 0) {
      if (near - 4...near + 8).contains(ayah) {
        if ayah == 1, !page.basmala.isEmpty {
          LinesView(lines: page.basmala, setting: page.setting).foregroundStyle(Ink.saffron)
          Spacer().frame(height: page.setting.gap)
        }
        LinesView(lines: page.ayahs[ayah - 1], setting: page.setting).foregroundStyle(Ink.ink)
        Text(String(ayah))
          .font(.system(size: 13, weight: .medium))
          .foregroundStyle(Ink.inkSoft)
          .frame(height: page.setting.number)
      }
    }
    .frame(maxWidth: .infinity)
    .frame(height: page.height(ayah), alignment: .top)
  }
}

/* A surah set in lines for this watch. */
struct SetSurah {
  let setting: Setting
  let basmala: [String]
  let ayahs: [[String]]

  static func make(_ n: Int, _ setting: Setting, skip: Int, at: Int) async -> SetSurah {
    let text = await Quran.surah(n)
    return await Task.detached(priority: .userInitiated) {
      var widths: [String: CGFloat] = [:]
      var ayahs = text.ayahs.map { setting.lines($0, &widths) }
      ayahs[at - 1].removeFirst(min(skip, ayahs[at - 1].count - 1))
      return SetSurah(setting: setting, basmala: text.basmala.map { setting.lines($0, &widths) } ?? [], ayahs: ayahs)
    }.value
  }

  func height(_ ayah: Int) -> CGFloat {
    let head = ayah == 1 && !basmala.isEmpty ? CGFloat(basmala.count) * setting.line + setting.gap : 0
    return head + CGFloat(ayahs[ayah - 1].count) * setting.line + setting.number
  }
}

struct LinesView: View {
  let lines: [String]
  let setting: Setting

  var body: some View {
    VStack(spacing: 0) {
      ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
        /* Each line keeps its full height and only stands closer to the next, so no mark is cut. */
        Text(line)
          .font(.custom(Setting.face, fixedSize: setting.size))
          .fixedSize()
          .frame(width: setting.width, height: setting.line)
      }
    }
    .environment(\.layoutDirection, .rightToLeft)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(lines.joined(separator: " "))
  }
}

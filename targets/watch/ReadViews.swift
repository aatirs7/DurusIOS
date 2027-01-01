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

/* One surah, ayah after ayah. The crown scrolls it. */
struct ReaderView: View {
  @EnvironmentObject private var store: Store
  let surah: Int
  let start: Int
  /* Lines left out at the top, for pictures of the middle of a long ayah. */
  var skip = 0

  @State private var text: SurahText?
  @State private var top: Int?

  var body: some View {
    GeometryReader { box in
      if let text {
        let width = box.size.width - 12
        let setting = Setting(size: (box.size.width * 0.165).rounded(), width: width)
        ScrollView {
          LazyVStack(spacing: 0) {
            ForEach(1...text.ayahs.count, id: \.self) { ayah in
              VStack(spacing: 0) {
                if ayah == 1, let basmala = text.basmala {
                  AyahView(text: basmala, setting: setting).foregroundStyle(Ink.saffron)
                }
                AyahView(text: text.ayahs[ayah - 1], setting: setting, skip: ayah == start ? skip : 0)
                Text(String(ayah))
                  .font(.system(size: 13, weight: .medium))
                  .foregroundStyle(Ink.inkSoft)
                  .padding(.top, 2)
                  .padding(.bottom, 12)
              }
              .frame(maxWidth: .infinity)
            }
          }
          .scrollTargetLayout()
        }
        .scrollPosition(id: $top, anchor: .top)
        .onChange(of: top) { _, ayah in
          if let ayah { store.read(surah: surah, ayah: ayah) }
        }
      } else {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .background(Ink.paper.ignoresSafeArea())
    .navigationTitle(Quran.surahs[surah - 1].en)
    .navigationBarTitleDisplayMode(.inline)
    .task {
      if text != nil { return }
      let read = await Quran.surah(surah)
      top = min(max(1, start), read.ayahs.count)
      text = read
      store.read(surah: surah, ayah: top ?? 1)
    }
    .onDisappear { Phone.shared.sendPlace() }
  }
}

struct AyahView: View {
  let text: String
  let setting: Setting
  var skip = 0

  var body: some View {
    VStack(spacing: 0) {
      ForEach(Array(setting.lines(text).dropFirst(skip).enumerated()), id: \.offset) { _, line in
        /* Each line keeps its full height and only stands closer to the next, so no mark is cut. */
        Text(line)
          .font(.custom(Setting.face, fixedSize: setting.size))
          .fixedSize()
          .frame(width: setting.width, height: setting.line)
      }
    }
    .environment(\.layoutDirection, .rightToLeft)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(text)
  }
}

import CoreText
import SwiftUI

/*
  The Quran on the watch: Tanzil's Uthmani text, copied from the app letter for
  letter by scripts/make-watch-quran.ts. Nothing here changes it.
*/
struct SurahName: Decodable, Identifiable {
  let n: Int
  let ar: String
  let en: String
  let ayahs: Int
  var id: Int { n }
}

struct SurahText: Decodable {
  let basmala: String?
  let ayahs: [String]
}

enum Quran {
  static let surahs: [SurahName] = load("surahs")

  private struct File: Decodable { let surahs: [SurahText] }
  private static let text: [SurahText] = (load("quran") as File).surahs

  /* Reads the whole text the first time, away from the screen's own thread. */
  static func surah(_ n: Int) async -> SurahText {
    await Task.detached(priority: .userInitiated) { text[n - 1] }.value
  }

  /* Both files are in the app, so a failure here is a broken build. */
  private static func load<T: Decodable>(_ name: String) -> T {
    let url = Bundle.main.url(forResource: name, withExtension: "json")!
    return try! JSONDecoder().decode(T.self, from: Data(contentsOf: url))
  }
}

/* An ayah set in lines by whole words, so that no word is ever cut or split. */
struct Setting: Equatable {
  static let face = "AmiriQuran-Regular"
  let size: CGFloat
  let width: CGFloat
  /* The app's own spacing for Amiri Quran. */
  var line: CGFloat { (size * 1.85).rounded() }
  /* Under the basmala. */
  var gap: CGFloat { (size * 0.4).rounded() }
  /* The ayah's number, clear of the last line's low marks. */
  var number: CGFloat { (size * 1.5).rounded() }

  init(screen: CGFloat) {
    size = (screen * 0.165).rounded()
    width = screen - 12
  }

  /* A word's width, and how far its marks reach above and below the line it stands on. */
  struct Reach { var width: CGFloat; var up: CGFloat; var down: CGFloat }

  func measure(_ text: String) -> Reach {
    let font = CTFontCreateWithName(Self.face as CFString, size, nil)
    let run = NSAttributedString(string: text, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
    let line = CTLineCreateWithAttributedString(run)
    let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
    /* A space has no ink. */
    let drawn = ink.maxY.isFinite && ink.minY.isFinite
    return Reach(width: CTLineGetTypographicBounds(line, nil, nil, nil), up: drawn ? max(0, ink.maxY) : 0, down: drawn ? max(0, -ink.minY) : 0)
  }

  /* Joined with spaces, the lines are the ayah again. `known` keeps each word's measure for the next ayah. */
  func lines(_ ayah: String, _ known: inout [String: Reach]) -> [SetLine] {
    func reach(_ word: String) -> Reach {
      if let had = known[word] { return had }
      let r = measure(word)
      known[word] = r
      return r
    }
    let space = reach(" ").width
    var out: [(text: String, reach: Reach)] = []
    for part in ayah.split(separator: " ", omittingEmptySubsequences: false) {
      let word = String(part)
      let r = reach(word)
      if let last = out.last, last.reach.width + space + r.width <= width {
        out[out.count - 1] = (
          last.text + " " + word,
          Reach(width: last.reach.width + space + r.width, up: max(last.reach.up, r.up), down: max(last.reach.down, r.down))
        )
      } else {
        out.append((word, r))
      }
    }
    return out.indices.map { i in
      let need = i + 1 < out.count ? out[i].reach.down + out[i + 1].reach.up + 1 : 0
      return SetLine(text: out[i].text, extra: max(0, need - line).rounded(.up))
    }
  }
}

/* One line, and the room added under it where its low marks would run into the next line's high ones. */
struct SetLine: Equatable {
  let text: String
  let extra: CGFloat
}

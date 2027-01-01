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

  func measure(_ text: String) -> CGFloat {
    let font = CTFontCreateWithName(Self.face as CFString, size, nil)
    let run = NSAttributedString(string: text, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
    return CTLineGetTypographicBounds(CTLineCreateWithAttributedString(run), nil, nil, nil)
  }

  /*
    Swift counts a space and the pause sign on it as one character, so a pause
    sign stays with the word before it. Joined with spaces, the lines are the
    ayah again.
  */
  func lines(_ ayah: String, _ widths: inout [String: CGFloat]) -> [String] {
    func wide(_ word: String) -> CGFloat {
      if let known = widths[word] { return known }
      let w = measure(word)
      widths[word] = w
      return w
    }
    let space = wide(" ")
    var out: [String] = []
    var now = ""
    var used: CGFloat = 0
    for part in ayah.split(separator: " ", omittingEmptySubsequences: false) {
      let word = String(part)
      let w = wide(word)
      if now.isEmpty {
        now = word
        used = w
      } else if used + space + w <= width {
        now += " " + word
        used += space + w
      } else {
        out.append(now)
        now = word
        used = w
      }
    }
    if !now.isEmpty { out.append(now) }
    return out
  }
}

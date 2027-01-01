import SwiftUI

/* Durus's dark colors, the same as `dark` in src/theme/tokens.ts (src/watch/native.test.ts checks). */
enum Ink {
  static let paper = Color(hex: 0x131722)
  static let surface = Color(hex: 0x1b2130)
  static let ink = Color(hex: 0xe9e7e1)
  static let inkSoft = Color(hex: 0xa2a9b8)
  static let lapis = Color(hex: 0x7fa0dc)
  static let saffron = Color(hex: 0xd6ac5e)
}

extension Color {
  init(hex: UInt32) {
    self.init(.sRGB, red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
  }
}

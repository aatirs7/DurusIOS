/* A page of Quran text exactly as the app sets it, without and with its room (src/theme/quranRoom.ts). Built by .github/workflows/ios-text.yml. */
import { AmiriQuran_400Regular } from "@expo-google-fonts/amiri-quran";
import { Amiri_400Regular } from "@expo-google-fonts/amiri";
import { useFonts } from "expo-font";
import { ScrollView, Text, View } from "react-native";

import { quranRoom } from "@/theme/quranRoom";
import { FONTS, QURAN_FONTS } from "@/theme/typography";

const AYAH = "ٱلَّذِينَ ءَامَنُوا۟ وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ ٱللَّهِ ۗ أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ";
const One = ({ family, size, ratio, room }) => {
  const style = { fontFamily: family, fontSize: size, lineHeight: Math.round(size * ratio), writingDirection: "rtl", textAlign: "right" };
  return (
    <View style={{ marginVertical: 8, backgroundColor: "#dfe3f2" }}>
      <Text style={[style, room && quranRoom(style)?.style]}>{AYAH}</Text>
    </View>
  );
};

export default function App() {
  const [ready] = useFonts({
    AmiriQuran_400Regular,
    Amiri_400Regular,
    [FONTS.mushaf]: require("./assets/fonts/UthmanicHafs1Ver18.ttf"),
    [QURAN_FONTS.indopak.family]: require("./assets/fonts/AlQuranIndoPak.ttf"),
  });
  if (!ready) return null;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#fff" }} contentContainerStyle={{ padding: 16, paddingTop: 60 }}>
      {[1.8, 2.15].flatMap((ratio) => [false, true].map((room) => <One key={`${ratio}${room}`} family={FONTS.quran} size={28} ratio={ratio} room={room} />))}
      {[false, true].map((room) => <One key={`a${room}`} family={FONTS.arabicRegular} size={24} ratio={1.8} room={room} />)}
      {[false, true].map((room) => <One key={`i${room}`} family={QURAN_FONTS.indopak.family} size={26} ratio={1.8} room={room} />)}
      {[false, true].map((room) => <One key={`m${room}`} family={FONTS.mushaf} size={26} ratio={1.8} room={room} />)}
    </ScrollView>
  );
}

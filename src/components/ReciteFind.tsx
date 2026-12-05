import { Modal, Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { Button } from "@/components/Button";
import { RecitedAyah } from "@/components/RecitedAyah";
import { ReciteModel } from "@/components/ReciteModel";
import { Text } from "@/components/Text";
import { useRecite } from "@/recite/useRecite";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Recite to find: recite any ayah and Durus finds it, the word you are on
  lighting up as you go, then opens the reader there. Everything is heard on
  the phone.
*/

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.paper },
  top: { flexDirection: "row", justifyContent: "flex-end", padding: space(2) },
  body: { paddingHorizontal: MARGIN, paddingBottom: space(6), gap: space(3), alignItems: "stretch" },
  mic: { width: 112, height: 112, borderRadius: 56, alignItems: "center", justifyContent: "center", alignSelf: "center", backgroundColor: t.colors.lapis },
  ring: { position: "absolute", width: 112, height: 112, borderRadius: 56, backgroundColor: t.colors.lapis },
  found: { borderRadius: 20, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), gap: space(1.5) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 54, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
}));

export function ReciteFind({ visible, onClose, onOpen }: { visible: boolean; onClose: () => void; onOpen: (surah: number, ayah?: number) => void }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <Body onClose={onClose} onOpen={onOpen} /> : null}
    </Modal>
  );
}

function Body({ onClose, onOpen }: { onClose: () => void; onOpen: (surah: number, ayah?: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const r = useRecite(null);
  const on = r.phase === "listening" || r.phase === "starting";
  const found = r.word && (r.tracker === "locked" || r.tracker === "ambiguous") ? r.word : null;
  const meta = found ? SURAHS[found.surah - 1] : null;

  const close = () => {
    void r.stop();
    onClose();
  };
  const open = (surah: number, ayah?: number) => {
    void r.stop();
    onOpen(surah, ayah);
  };

  const line =
    r.phase === "denied"
      ? "Allow the microphone for Durus in Settings to recite."
      : r.phase === "error"
        ? (r.error ?? "Listening did not start.")
        : !on
          ? "Tap and start reciting, from anywhere in the Quran."
          : r.tracker === "locked"
            ? "Found it. Keep going, or open it."
            : r.tracker === "ambiguous"
              ? "Narrowing it down. Keep reciting."
              : "Listening…";

  return (
    <View style={s.page}>
      <View style={s.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={10}>
          <Text color="lapis">Done</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={s.body}>
        <View style={{ alignItems: "center", gap: space(0.75) }}>
          <Arabic variant="title" color="lapis">
            اقْرَأْ
          </Arabic>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            Recite to find
          </Text>
        </View>

        {r.model.kind !== "ready" ? (
          <ReciteModel />
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop listening" : "Start listening"} onPress={on ? () => void r.stop() : () => void r.start()} style={{ alignSelf: "center" }}>
              {on ? <View pointerEvents="none" style={[s.ring, { opacity: 0.12 + r.level * 0.25, transform: [{ scale: 1.1 + r.level * 0.45 }] }]} /> : null}
              <View style={s.mic}>
                <Svg width={40} height={40} viewBox="0 0 24 24">
                  {on ? (
                    <Path d="M8 8h8v8H8z" fill={theme.colors.paper} />
                  ) : (
                    <>
                      <Path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z" fill={theme.colors.paper} />
                      <Path d="M6 11a6 6 0 0 0 12 0M12 17v3.5" stroke={theme.colors.paper} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                    </>
                  )}
                </Svg>
              </View>
            </Pressable>
            <Text color="inkSoft" style={{ textAlign: "center" }}>
              {line}
            </Text>

            {found && meta ? (
              <View style={s.found}>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {`${meta.en}, ${meta.meaning}`}
                </Text>
                <Text style={{ textAlign: "center" }}>{`${meta.en} ${found.surah}:${found.ayah}`}</Text>
                <RecitedAyah words={ayahForDisplay(meta.start + found.ayah - 1).split(" ")} style={s.ayah} current={found.word} />
                <Button label={`Open at ${found.surah}:${found.ayah}`} onPress={() => open(found.surah, found.ayah)} />
                <Button label="Read the surah from the start" variant="text" onPress={() => open(found.surah)} />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

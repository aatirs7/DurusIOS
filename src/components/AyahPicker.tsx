import { Modal, Pressable, View } from "react-native";

import { Backdrop } from "@/components/Backdrop";
import { Glass } from "@/components/Glass";
import { NumberGrid } from "@/components/NumberGrid";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

const useStyles = makeStyles((t) => ({
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  frame: { borderRadius: 30, padding: space(1), overflow: "hidden" },
  panel: { borderRadius: 24, backgroundColor: t.colors.paper, padding: space(2), gap: space(1.5), alignItems: "center" },
}));

/*
  Another ayah of the surah being read, from a tap on an ayah's number (owner,
  28 Dec): a small card of its numbers, on the one tapped. A number goes there;
  a tap outside puts it away. A first version, for the owner to revise.
*/
export function AyahPicker({ surah, ayah, onClose, onGo }: { surah: number; ayah: number; onClose: () => void; onGo: (ayah: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const meta = SURAHS[surah - 1];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Backdrop onPress={onClose} dark={theme.dark}>
        <View style={s.middle} pointerEvents="box-none">
          <Pressable onPress={() => {}} accessible={false}>
            <Glass style={s.frame}>
              <View style={s.panel}>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {`${meta.en}, go to ayah`}
                </Text>
                <NumberGrid
                  count={meta.ayahs}
                  from={ayah}
                  label={(n) => `Go to ayah ${n}`}
                  onPick={(n) => {
                    haptics.select();
                    onGo(n);
                  }}
                />
              </View>
            </Glass>
          </Pressable>
        </View>
      </Backdrop>
    </Modal>
  );
}

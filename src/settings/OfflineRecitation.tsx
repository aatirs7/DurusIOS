import { Platform, Switch } from "react-native";

import { showAlert } from "@/lib/alert";
import { Field } from "@/components/Field";
import { Group } from "@/components/Group";
import { Text } from "@/components/Text";
import { canPlayWordAudio } from "@/lib/wordAudio";
import {
  downloadSummary,
  recitationCredit,
  removeAllRecitations,
  syncOfflineRecitation,
  useRecitationDownloads,
} from "@/quran/offlineAudio";
import { quranApiConfigured } from "@/quran/remote";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";

import { useSwitchColors } from "./kit";

/* Whether this build can keep recitation offline at all. */
export function offlineRecitationAvailable(): boolean {
  /* A browser does not keep the files: a phone feature. */
  return Platform.OS !== "web" && canPlayWordAudio() && quranApiConfigured();
}

/*
  Offline recitation: the learner's choice to keep the whole Quran's
  recitation on the phone (Quran Foundation allows this when the learner
  chooses it; see src/quran/offlineAudio.ts). Shown only on builds that can
  play audio.
*/
export function OfflineRecitation() {
  useRecitationDownloads();
  const sw = useSwitchColors();
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const translationId = usePrefs((st) => st.translationId);
  const on = usePrefs((st) => st.offlineAudio) === true;
  const setOn = usePrefs((st) => st.setOfflineAudio);
  if (!offlineRecitationAvailable()) return null;
  const sum = downloadSummary(reciterId);
  const mb = Math.round(sum.bytes / 1_000_000);
  return (
    <Group title="Offline recitation" footer={recitationCredit(reciterId)}>
      <Field label="Keep it on this phone" hint="Downloads in the background, plays without a connection">
        <Switch
          value={on}
          onValueChange={(next) => {
            if (next) {
              setOn(true);
              syncOfflineRecitation(translationId, reciterId);
            } else {
              showAlert("Turn off offline recitation?", "The downloaded recitation is removed. Listening will need a connection.", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Turn off",
                  style: "destructive",
                  onPress: () => {
                    setOn(false);
                    removeAllRecitations();
                  },
                },
              ]);
            }
          }}
          trackColor={sw}
        />
      </Field>
      {on ? (
        /* Two lines always, so the progress text never changes the page's height mid scroll. */
        <Text variant="label" color="inkSoft" numberOfLines={2} style={{ paddingVertical: space(1.5), minHeight: 2 * 18 + space(3) }}>
          {sum.active
            ? `Downloading surah ${sum.active.surah}, ayah ${sum.active.done} of ${sum.active.total}. ${sum.surahs} of 114 started, ${mb} MB so far.`
            : `${sum.surahs} of 114 surahs on this phone, ${mb} MB.`}
        </Text>
      ) : null}
    </Group>
  );
}

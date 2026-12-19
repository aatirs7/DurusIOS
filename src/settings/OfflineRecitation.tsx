import { Alert, Pressable, Switch } from "react-native";

import { Field } from "@/components/Field";
import { Group } from "@/components/Group";
import { Text } from "@/components/Text";
import { canPlayWordAudio } from "@/lib/wordAudio";
import {
  downloadSummary,
  keptReciters,
  removeAllRecitations,
  removeOtherVoices,
  syncOfflineRecitation,
  useRecitationDownloads,
} from "@/quran/offlineAudio";
import { reciterName, reciterSize } from "@/quran/reciters";
import { quranApiConfigured } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";

import { useSwitchColors } from "./kit";

/* Whether this build can keep recitation offline at all. */
export function offlineRecitationAvailable(): boolean {
  return canPlayWordAudio() && quranApiConfigured();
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
  /* Kept for one voice: choosing another to listen to leaves the kept one as it is. */
  const kept = usePrefs((st) => (st.offlineAudio === true ? (st.offlineReciter ?? 7) : null));
  const on = kept === reciterId;
  const setOn = usePrefs((st) => st.setOfflineAudio);
  if (!offlineRecitationAvailable()) return null;
  const sum = downloadSummary(reciterId);
  const mb = Math.round(sum.bytes / 1_000_000);
  /* Surahs downloaded one by one, in any voice. */
  const some = kept === null ? keptReciters().map(downloadSummary) : [];
  const someSurahs = some.reduce((n, x) => n + x.surahs, 0);
  const someMb = Math.max(1, Math.round(some.reduce((n, x) => n + x.bytes, 0) / 1_000_000));
  return (
    <Group title="Listen offline" footer="One reciter is saved at a time. To save a different one, choose it under Reciter first.">
      {/* Named for the reciter chosen (owner, 18 Dec: it read as if only Mishari could be saved). */}
      <Field label={`Download ${reciterName(reciterId)}`} hint={`The whole Quran, about ${reciterSize(reciterId)}, so listening works without a connection. Keep Durus open while it downloads`}>
        <Switch
          value={on}
          onValueChange={(next) => {
            const keep = () => {
              removeOtherVoices(reciterId);
              setOn(true, reciterId);
              syncOfflineRecitation(translationId, reciterId);
            };
            if (next && kept !== null) {
              Alert.alert(`Keep ${reciterName(reciterId)} instead?`, `One recitation is kept at a time. ${reciterName(kept)} is removed from this phone, and this one downloads, about ${reciterSize(reciterId)}.`, [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Download",
                  onPress: () => {
                    removeAllRecitations();
                    keep();
                  },
                },
              ]);
            } else if (next) {
              keep();
            } else {
              Alert.alert("Turn off offline recitation?", "The downloaded recitation is removed. Listening will need a connection.", [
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
            ? `Downloading ${SURAHS[sum.active.surah - 1].en}. ${sum.surahs} of 114 surahs on this phone, ${mb} MB so far.`
            : `${sum.surahs} of 114 surahs on this phone, ${mb} MB.`}
        </Text>
      ) : kept !== null ? (
        <Text variant="label" color="inkSoft" style={{ paddingVertical: space(1.5) }}>
          {`${reciterName(kept)} is on this phone, and plays offline when chosen.`}
        </Text>
      ) : someSurahs > 0 ? (
        <Field label={`${someSurahs} ${someSurahs === 1 ? "surah" : "surahs"} on this phone`} hint={`${someMb} MB`}>
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() =>
              Alert.alert("Remove the downloaded surahs?", "Listening to them will need a connection.", [
                { text: "Cancel", style: "cancel" },
                { text: "Remove", style: "destructive", onPress: removeAllRecitations },
              ])
            }
          >
            <Text color="lapis">Remove</Text>
          </Pressable>
        </Field>
      ) : (
        <Text variant="label" color="inkSoft" style={{ paddingVertical: space(1.5) }}>
          For one surah, tap Download under its title.
        </Text>
      )}
    </Group>
  );
}

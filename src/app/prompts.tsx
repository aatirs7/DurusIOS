import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";

import { AiNotice, AiOff } from "@/components/AiNotice";
import { BackBar } from "@/components/BackBar";
import { Button } from "@/components/Button";
import { OfflineCard } from "@/components/OfflinePrompt";
import { ReciteModel } from "@/components/ReciteModel";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { sendTestReminder } from "@/lib/notifications";
import { MARGIN, space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  Preview prompts (owner, 16 Dec: "show me what they look like so I can
  edit the design"). Every question Durus asks, drawn here on demand. The
  buttons do nothing, so nothing on the phone changes. Developer rows only
  (hold the version in About).
*/

const noop = () => {};

/* Apple draws these; only the sentence is ours (app.json, needs a build to change). */
const APPLE = [
  ["Microphone", "Durus listens while you recite or speak a search. Recitation is heard on your phone and never uploaded."],
  ["Speech recognition", "Durus turns what you say into a search."],
  ["Location", "Durus uses your approximate location only to work out prayer times and name your city. Durus never sends it to its servers."],
  ["Notifications", "No sentence of ours: Apple asks \"Durus would like to send you notifications\"."],
] as const;

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, paddingBottom: space(8), gap: space(1.5) },
  head: { paddingTop: space(3), gap: 2 },
  scrim: { borderRadius: 28, padding: space(2), backgroundColor: t.dark ? "rgba(8,10,16,0.55)" : "rgba(20,30,60,0.28)" },
  apple: { borderRadius: 14, padding: space(1.75), gap: 4, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule },
}));

function Head({ title, where }: { title: string; where: string }) {
  const s = useStyles();
  return (
    <View style={s.head}>
      <Text variant="eyebrow" color="lapis">
        {title}
      </Text>
      <Text variant="label" color="inkFaint">
        {where}
      </Text>
    </View>
  );
}

export default function Prompts() {
  const s = useStyles();
  const [aiKey, setAiKey] = useState(0);
  return (
    <Screen>
      <BackBar fallback="/settings/phone" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        <Text variant="pageTitle">Preview prompts</Text>
        <Text color="inkSoft">Every question Durus asks, as it looks now. The buttons here do nothing.</Text>

        <Head title="Search uses AI" where="Home, the first search that would go to the AI. Fades in under the search box." />
        <AiNotice key={aiKey} onContinue={noop} onLater={noop} />
        <Button label="Play it again" variant="quiet" onPress={() => setAiKey((k) => k + 1)} />
        <Head title="After Not now" where="Home, under the search box, until Use AI." />
        <AiOff onUse={noop} />

        <Head title="Listen offline?" where="The reader, on the second visit or after the first ayah played. Over a dimmed page." />
        <View style={s.scrim}>
          <OfflineCard surah={8} onAnswer={noop} />
        </View>

        <Head title="Recitation download" where="The Recite screen and the memorization test, if the model is not on the phone yet. It usually downloads on its own after launch." />
        <ReciteModel preview={{ kind: "none" }} />
        <ReciteModel preview={{ kind: "downloading", fraction: 0.4 }} />
        <ReciteModel preview={{ kind: "error", message: "The download kept dropping. Try again on Wi-Fi." }} />

        <Head title="Voice search, not allowed" where="Home, the microphone in the search box, when the microphone is off for Durus." />
        <Button
          label="Show the alert"
          variant="quiet"
          onPress={() => Alert.alert("Voice search", "Allow the microphone and speech recognition for Durus in Settings to search by voice.")}
        />

        <Head title="Morning adhkar reminder" where="Every day at 6, if turned on. Tapping it opens the adhkar. This one comes in five seconds: close the app after pressing." />
        <Button label="Send it" variant="quiet" onPress={() => void sendTestReminder("adhkar")} />

        <Head title="Apple's questions" where="Apple draws these and asks each only once. Only the sentence under the title is ours, and changing it needs a new build." />
        {APPLE.map(([name, line]) => (
          <View key={name} style={s.apple}>
            <Text>{name}</Text>
            <Text variant="label" color="inkSoft">
              {line}
            </Text>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

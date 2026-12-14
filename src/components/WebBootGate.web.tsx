import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useDbGate } from "@/data/client.web";
import { space } from "@/theme/layout";

/*
  Web only. Drawn by the root layout while the app is not ready. The database
  can be held up two ways that a person can act on (see client.web.ts): the
  browser lacks what it needs, or Durus is open in another tab.
*/
export function WebBootGate() {
  const state = useDbGate((s) => s.state);
  const takeOver = useDbGate((s) => s.takeOver);

  if (state === "unsupported") {
    return (
      <Page title="This browser cannot run Durus.">
        <Text color="inkSoft">
          Durus keeps your progress in the browser and needs a recent Chrome, Edge or Firefox. Private windows may not
          allow it.
        </Text>
        <Text color="inkFaint" variant="label">
          On an iPhone, the Durus app is the way in.
        </Text>
      </Page>
    );
  }
  if (state === "elsewhere") {
    return (
      <Page title="Durus is open in another tab.">
        <Text color="inkSoft">
          Durus can run in one tab at a time. Close the other tab and this one opens by itself, or use Durus here
          instead.
        </Text>
        <View style={{ alignItems: "flex-start" }}>
          <Button label="Use Durus here" onPress={takeOver} />
        </View>
      </Page>
    );
  }
  return null;
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <Screen>
        <View style={{ flex: 1, justifyContent: "center", gap: space(2), maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Text variant="pageTitle">{title}</Text>
          {children}
        </View>
      </Screen>
    </SafeAreaProvider>
  );
}

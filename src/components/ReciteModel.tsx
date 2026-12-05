import { View } from "react-native";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { downloadMegabytes, downloadModel, useModelState } from "@/recite/model";
import { space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  The one-time download every recitation feature needs, offered where it is
  needed and never started on its own (downloads are the learner's choice).
*/

const useStyles = makeStyles((t) => ({
  card: { borderRadius: 20, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), gap: space(1.5), alignItems: "center" },
  bar: { height: 6, alignSelf: "stretch", borderRadius: 3, backgroundColor: t.colors.surfaceSunk, overflow: "hidden" },
  fill: { height: 6, backgroundColor: t.colors.lapis },
}));

export function ReciteModel() {
  const s = useStyles();
  const model = useModelState();
  if (model.kind === "ready") return null;
  return (
    <View style={s.card}>
      <Text style={{ textAlign: "center" }}>Durus can listen as you recite.</Text>
      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
        {`It needs a one-time download of ${downloadMegabytes()} MB. It stays on this phone and works offline, and nothing you recite leaves your phone.`}
      </Text>
      {model.kind === "downloading" ? (
        <>
          <View style={s.bar}>
            <View style={[s.fill, { width: `${Math.round(model.fraction * 100)}%` }]} />
          </View>
          <Text variant="label" color="inkSoft">{`Downloading, ${Math.round(model.fraction * 100)}%`}</Text>
        </>
      ) : (
        <>
          {model.kind === "error" ? (
            <Text variant="label" color="clay" style={{ textAlign: "center" }}>
              {model.message}
            </Text>
          ) : null}
          <Button label={model.kind === "error" ? "Try again" : "Download"} onPress={() => void downloadModel().catch(() => undefined)} />
        </>
      )}
      <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
        Recitation listening by Tilawa (tilawa.dev)
      </Text>
    </View>
  );
}

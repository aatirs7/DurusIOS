import type { EngineEvent } from "@tilawa/core";
import { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, View } from "react-native";

import { BackBar } from "@/components/BackBar";
import { Button } from "@/components/Button";
import { Group, LinkRow } from "@/components/Group";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { hearsLetters, hearsVowels, loadEngine, listen, loadMs, type Listening } from "@/recite/engine";
import { downloadMegabytes, downloadModel, removeModel, useModelState } from "@/recite/model";
import { vowelNote } from "@/recite/marks";
import { canRecite } from "@/recite/native";
import { micPermission } from "@/recite/mic";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Recitation test (TestFlight, December 2026): the go or no-go for the
  recitation features. Download the model, recite, and see on a real phone
  how fast it finds you, whether it keeps up, and what it marks. Reached from
  Settings, This phone, only on a build with the engine.
*/

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, paddingBottom: space(8), gap: space(3) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 54, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
  stat: { flexDirection: "row", justifyContent: "space-between", paddingVertical: space(1.25) },
  meter: { height: 6, borderRadius: 3, backgroundColor: t.colors.lapis },
  row: { flexDirection: "row", gap: space(1) },
}));

type Word = { surah: number; ayah: number; word: number };

export default function ReciteLab() {
  const s = useStyles();
  const theme = useTheme();
  const model = useModelState();
  const [mode, setMode] = useState<"find" | "check">("find");
  const [passage, setPassage] = useState({ surah: "67", from: "1", to: "5" });
  const [live, setLive] = useState<Listening | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<string>("");
  const [word, setWord] = useState<Word | null>(null);
  const [lockedAfter, setLockedAfter] = useState<number | null>(null);
  const [marks, setMarks] = useState<string[]>([]);
  const [level, setLevel] = useState(0);
  const [rtf, setRtf] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const note = (line: string) => setLog((l) => [line, ...l].slice(0, 30));
  const liveRef = useRef<Listening | null>(null);

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setRtf(live.realTimeFactor()), 1000);
    return () => clearInterval(id);
  }, [live]);
  useEffect(() => () => void liveRef.current?.stop(), []);

  if (!canRecite()) {
    return (
      <Screen>
        <BackBar fallback="/settings" />
        <View style={s.body}>
          <Text>This build does not have the recitation engine.</Text>
        </View>
      </Screen>
    );
  }

  const onEvent = (e: EngineEvent) => {
    if (e.type === "position") {
      setState(e.state);
      const w = e.observed[0]?.word;
      if (w) setWord(w);
      if (e.state === "locked") setLockedAfter((t) => t ?? e.timeMs);
    } else if (e.type === "checker" && e.state === "confirmed") {
      const l = e.location as Word | undefined;
      const vowel = vowelNote(e.expected, e.observed, e.errorClass);
      setMarks((m) => [...m, `${vowel ?? e.errorClass.replace(/_/g, " ")} at ${l ? `${l.surah}:${l.ayah} word ${l.word}` : "?"}`]);
    } else if (e.type === "capabilities") {
      note(`model ${e.modelVersion} (${e.tier}, ${e.backend})`);
    }
  };

  const start = async () => {
    setBusy(true);
    try {
      if ((await micPermission(true)) !== "granted") {
        Alert.alert("Microphone", "Allow the microphone for Durus in Settings to test recitation.");
        return;
      }
      setWord(null);
      setLockedAfter(null);
      setMarks([]);
      setState("starting");
      const p = mode === "check" ? { surah: Number(passage.surah), fromAyah: Number(passage.from), toAyah: Number(passage.to) } : null;
      const l = await listen(p, onEvent, setLevel, { vowels: true });
      liveRef.current = l;
      setLive(l);
      note(`vowels (Tilawa v5): ${hearsVowels() ? "on" : "not on this phone yet"}`);
      note(`letters: ${hearsLetters() ? "on" : "off"}`);
      note(`listening (${mode})${loadMs !== null ? `, engine loaded in ${loadMs} ms` : ""}`);
    } catch (e) {
      note(`error: ${e instanceof Error ? e.message : String(e)}`);
      setState("error");
    } finally {
      setBusy(false);
    }
  };
  const stop = async () => {
    const l = liveRef.current;
    if (!l) return;
    setBusy(true);
    await l.stop();
    note(`stopped. real-time factor ${l.realTimeFactor().toFixed(3)}, mistakes ${l.session.mistakes().length}`);
    liveRef.current = null;
    setLive(null);
    setLevel(0);
    setBusy(false);
  };

  const meta = word ? SURAHS[word.surah - 1] : null;
  const words = word && meta ? ayahForDisplay(meta.start + word.ayah - 1).split(" ") : [];

  return (
    <Screen>
      <BackBar fallback="/settings" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Text variant="pageTitle" style={{ textAlign: "center" }}>
          Recitation test
        </Text>

        <Group title="Model" footer="Tilawa (tilawa.dev), on this phone. Nothing is uploaded.">
          {model.kind === "ready" ? (
            <>
              <LinkRow label="Load the engine" hint={loadMs !== null ? `${loadMs} ms` : undefined} chevron={false} onPress={() => void loadEngine().then(() => note(`engine loaded in ${loadMs} ms`), (e) => note(`load error: ${String(e)}`))} />
              <LinkRow label="Remove the model" tone="clay" chevron={false} onPress={() => removeModel()} />
            </>
          ) : model.kind === "downloading" ? (
            <LinkRow label={`Downloading ${Math.round(model.fraction * 100)}%`} chevron={false} disabled onPress={() => undefined} />
          ) : (
            <LinkRow
              label={`Download (${downloadMegabytes()} MB)`}
              hint={model.kind === "error" ? model.message : undefined}
              chevron={false}
              onPress={() => {
                const t0 = Date.now();
                downloadModel().then(
                  () => note(`downloaded in ${Math.round((Date.now() - t0) / 1000)} s`),
                  (e) => note(`download error: ${String(e)}`),
                );
              }}
            />
          )}
        </Group>

        {model.kind === "ready" ? (
          <>
            <View style={s.row}>
              <Button label="Find where I am" variant={mode === "find" ? "primary" : "quiet"} style={{ flex: 1 }} onPress={() => setMode("find")} disabled={!!live} />
              <Button label="Check a passage" variant={mode === "check" ? "primary" : "quiet"} style={{ flex: 1 }} onPress={() => setMode("check")} disabled={!!live} />
            </View>
            {mode === "check" ? (
              <View style={s.row}>
                {(["surah", "from", "to"] as const).map((k) => (
                  <View key={k} style={{ flex: 1, gap: 4 }}>
                    <Text variant="label" color="inkSoft">
                      {k === "surah" ? "Surah" : k === "from" ? "From ayah" : "To ayah"}
                    </Text>
                    <TextField value={passage[k]} keyboardType="number-pad" onChangeText={(v) => setPassage((p) => ({ ...p, [k]: v.replace(/\D/g, "") }))} editable={!live} />
                  </View>
                ))}
              </View>
            ) : null}
            <Button label={live ? "Stop" : "Start reciting"} onPress={live ? stop : start} disabled={busy} />
            <View style={[s.meter, { width: `${Math.round(level * 100)}%` }]} />

            <Group title="Live">
              <View style={s.stat}>
                <Text color="inkSoft">State</Text>
                <Text>{state || "idle"}</Text>
              </View>
              <View style={s.stat}>
                <Text color="inkSoft">Found you after</Text>
                <Text>{lockedAfter === null ? "not yet" : `${(lockedAfter / 1000).toFixed(1)} s`}</Text>
              </View>
              <View style={s.stat}>
                <Text color="inkSoft">Keeping up (under 1 is good)</Text>
                <Text>{rtf ? rtf.toFixed(2) : "-"}</Text>
              </View>
              <View style={s.stat}>
                <Text color="inkSoft">Where</Text>
                <Text>{word && meta ? `${meta.en} ${word.surah}:${word.ayah}, word ${word.word}` : "-"}</Text>
              </View>
            </Group>

            {words.length > 0 ? (
              <Text style={s.ayah}>
                {words.map((w, i) => (
                  <Text key={i} style={i === (word?.word ?? 0) - 1 ? { color: theme.colors.lapis, textDecorationLine: "underline" } : undefined}>
                    {w + (i < words.length - 1 ? " " : "")}
                  </Text>
                ))}
              </Text>
            ) : null}

            <Group title="Marked">
              {marks.length === 0 ? <Text color="inkSoft" style={{ paddingVertical: space(1.25) }}>Nothing yet</Text> : marks.map((m, i) => <Text key={i} style={{ paddingVertical: space(1) }}>{m}</Text>)}
            </Group>
          </>
        ) : null}

        <Group title="Log">
          {log.length === 0 ? <Text color="inkSoft" style={{ paddingVertical: space(1.25) }}>Nothing yet</Text> : log.map((m, i) => <Text key={i} variant="label" style={{ paddingVertical: space(0.75) }}>{m}</Text>)}
        </Group>
      </ScrollView>
    </Screen>
  );
}

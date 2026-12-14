import { useRouter } from "expo-router";
import { Switch } from "react-native";

import { Field, Segmented, Stepper } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Text } from "@/components/Text";
import { TOTAL_LESSONS } from "@/engine/constants";
import { SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";

/* Settings, Learning: the course, the daily load, how cards ask, and the speed drill. */
export default function LearningSettings() {
  const router = useRouter();
  const { config, patch } = useSettingsConfig();
  const sw = useSwitchColors();
  if (!config) return null;

  return (
    <SettingsPage title="Learning" fallback="/settings">
      {/* Where you are in the course. Only Book 1 has content, so the book is shown, not offered. */}
      <Group title="Arabic course">
        <Field label="Book">
          <Text color="inkSoft">{`Book ${config.currentBook}`}</Text>
        </Field>
        <Field label="Current lesson">
          <Stepper
            value={config.currentLesson}
            min={1}
            max={TOTAL_LESSONS}
            onChange={(currentLesson) => patch({ currentLesson })}
          />
        </Field>
      </Group>

      <Group title="Daily study">
        <Field label="New words a day">
          <Stepper value={config.newPerDay} min={0} max={60} step={2} onChange={(newPerDay) => patch({ newPerDay })} />
        </Field>
        <Field label="Most reviews a day">
          <Stepper value={config.maxReviews} min={10} max={400} step={10} onChange={(maxReviews) => patch({ maxReviews })} />
        </Field>
      </Group>

      {/* Ask me filters what the queue draws and changes nothing scheduled. Typing only skips the choice rung (phrases stay on choice). */}
      <Group title="How you are asked">
        <Field label="Ask me in">
          <Segmented<"both" | "recognition" | "production">
            value={config.drillDirection}
            options={[
              { value: "both", label: "Both" },
              { value: "recognition", label: "Arabic" },
              { value: "production", label: "English" },
            ]}
            onChange={(drillDirection) => patch({ drillDirection })}
          />
        </Field>
        <Field label="Typing only" hint="Type or build every word, no multiple choice">
          <Switch value={config.typingOnly} onValueChange={(typingOnly) => patch({ typingOnly })} trackColor={sw} />
        </Field>
        <Field label="Show harakat" hint="The short vowels on every card">
          <Switch value={config.showHarakat} onValueChange={(showHarakat) => patch({ showHarakat })} trackColor={sw} />
        </Field>
      </Group>

      <Group title="Speed drill">
        <Field label="Time per word">
          <Stepper
            value={config.speedWindowMs}
            min={700}
            max={5000}
            step={100}
            format={(n) => `${(n / 1000).toFixed(1)}s`}
            onChange={(speedWindowMs) => patch({ speedWindowMs })}
          />
        </Field>
        <LinkRow
          label="Find my speed"
          hint="A short run with no clock, to set the time from how fast you read"
          onPress={() => router.push("/speed?mode=diagnostic")}
        />
      </Group>
    </SettingsPage>
  );
}

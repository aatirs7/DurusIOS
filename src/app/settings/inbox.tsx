import { useEffect, useState } from "react";
import { View } from "react-native";

import { GlassButton } from "@/components/Glass";
import { Group } from "@/components/Group";
import { Text } from "@/components/Text";
import { readFeedback, type FeedbackNote } from "@/lib/feedback";
import { SettingsPage } from "@/settings/kit";
import { useExtras } from "@/state/extras";
import { space } from "@/theme/layout";

const when = (at: string) => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

/* What people wrote, for the owner (1 Jan 2027). The server answers their account alone; the row is hidden for everyone else. */
export default function InboxPage() {
  const owner = useExtras((s) => s.gift?.role === "giver");
  const [notes, setNotes] = useState<FeedbackNote[] | null | "wait">("wait");
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!owner) return;
    let alive = true;
    void readFeedback().then((n) => alive && setNotes(n));
    return () => {
      alive = false;
    };
  }, [owner, round]);
  const again = () => {
    setNotes("wait");
    setRound((x) => x + 1);
  };
  const say = !owner ? "There is nothing here." : notes === "wait" ? "Loading" : notes === null ? "Could not load the messages." : notes.length === 0 ? "No messages yet." : null;
  return (
    <SettingsPage title="Messages" fallback="/settings/help">
      {say ? (
        <View style={{ gap: space(2), paddingTop: space(3) }}>
          <Text style={{ textAlign: "center" }}>{say}</Text>
          {owner && notes === null ? <GlassButton label="Try again" onPress={again} /> : null}
        </View>
      ) : null}
      {owner && Array.isArray(notes)
        ? notes.map((n) => (
            <Group key={n.id}>
              <View style={{ paddingVertical: space(2), gap: space(0.75) }}>
                <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                  {n.kind === "idea" ? "Idea" : "Problem"}
                </Text>
                <Text selectable style={{ textAlign: "center" }}>
                  {n.text}
                </Text>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {[when(n.at), n.build && `build ${n.build}`, n.os].filter(Boolean).join(", ")}
                </Text>
              </View>
            </Group>
          ))
        : null}
    </SettingsPage>
  );
}

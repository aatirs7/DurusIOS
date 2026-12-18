import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Switch } from "react-native";

import { Field, Segmented, Stepper } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Text } from "@/components/Text";
import { db } from "@/data/client";
import { hasStudiedBefore, highestBookLesson } from "@/data/drills";
import {
  BOOKS,
  bookOf,
  booksAvailable,
  firstOfBook,
  lessonNumber,
  lessonsAvailableIn,
  newWordsFloor,
} from "@/engine/books";
import { SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";

/* Settings, Learning: the course, the daily load, how cards ask, and the speed drill. */
export default function LearningSettings() {
  const router = useRouter();
  const { profileId, config, patch } = useSettingsConfig();
  const sw = useSwitchColors();
  /* What is on the phone decides what is offered: one book until the lessons
     of a second one are in the database. */
  const highest = useMemo(() => highestBookLesson(db), []);
  if (!config || profileId === null) return null;

  const at = bookOf(config.currentLesson);
  /* Also offered to somebody already in a later book whose lessons are not on
     this phone (the lesson came down from a newer phone), so there is always
     a way back to a book that is. */
  const choice = booksAvailable(highest) > 1 || at.book > 1;
  const fromBookOne = newWordsFloor(config.currentBook ?? 1, config.currentLesson) === firstOfBook(1);

  /*
    Choosing a book moves to its first lesson. currentBook, the book new words
    start from, moves with it in the same write: back to 1 for Book 1, and to
    the chosen book for somebody with no history in the earlier ones (they are
    taken to know them). Anyone who has studied the earlier books keeps it.
  */
  const chooseBook = (book: number) => {
    if (book === at.book) return;
    const first = firstOfBook(book);
    const known = config.currentBook ?? 1;
    const currentBook =
      book === 1 ? 1 : hasStudiedBefore(db, profileId, first) ? Math.min(known, book) : book;
    patch({ currentLesson: first, currentBook });
  };

  return (
    <SettingsPage title="Learning" fallback="/settings">
      {/* Where you are in the course. The book is a choice only once a second book has lessons on the phone. */}
      <Group title="Arabic course">
        <Field label="Book">
          {choice ? (
            <Segmented<string>
              value={String(at.book)}
              options={BOOKS.filter((b) => highest >= b.first || b.book === at.book).map((b) => ({
                value: String(b.book),
                label: `Book ${b.book}`,
              }))}
              onChange={(book) => chooseBook(Number(book))}
            />
          ) : (
            <Text color="inkSoft">{`Book ${at.book}`}</Text>
          )}
        </Field>
        {at.book > 1 ? (
          <Field label="New words from Book 1" hint="Off if you already know Book 1">
            <Switch
              value={fromBookOne}
              onValueChange={(on) => patch({ currentBook: on ? 1 : at.book })}
              trackColor={sw}
            />
          </Field>
        ) : null}
        <Field label="Current lesson">
          <Stepper
            value={at.lesson}
            min={1}
            max={Math.max(1, at.lesson, lessonsAvailableIn(at.book, highest))}
            onChange={(lesson) => patch({ currentLesson: lessonNumber(at.book, lesson) })}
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

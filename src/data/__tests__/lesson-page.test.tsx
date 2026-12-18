import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import LessonDetail from "@/app/lessons/[number]";
import { LRM } from "@/engine/direction";
import { useSession } from "@/state/session";

/*
  The lesson page, against the real seeded lessons (better-sqlite3 standing in
  for expo-sqlite): what the first page of a lesson says, that mixed text is
  set left to right, and that Next and Back walk every page of both books.
*/

jest.mock("@/data/client", () => {
  /* Test only: better-sqlite3 never reaches the app bundle from here. */
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Database = require("better-sqlite3");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require("drizzle-orm/better-sqlite3");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { migrate } = require("drizzle-orm/better-sqlite3/migrator");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const schema = require("@/data/schema");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require("node:path");
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, "..", "..", "..", "drizzle") });
  return { db, sqlite, DB_NAME: "test.db" };
});

const mockParams = { number: "1" };
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { db } = require("@/data/client");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { seedContent } = require("@/data/seed");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { profiles } = require("@/data/schema");
  seedContent(db);
  db.insert(profiles).values({ id: 1, name: "Learner" }).run();
  useSession.setState({ activeProfileId: 1 } as never);
});

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };

const textOf = (n: Node | string): string => (typeof n === "string" ? n : (n.children ?? []).map(textOf).join(""));

/* Every outermost Text on screen, top to bottom, with the marks taken out. */
function lines(): string[] {
  const out: string[] = [];
  const walk = (n: Node | string | null) => {
    if (n === null || typeof n === "string") return;
    if (n.type === "Text") {
      out.push(textOf(n).split(LRM).join(""));
      return;
    }
    (n.children ?? []).forEach(walk);
  };
  const tree = screen.toJSON() as unknown as Node | Node[];
  (Array.isArray(tree) ? tree : [tree]).forEach(walk);
  return out;
}

/* The outermost Text nodes that hold both Arabic and Latin letters. */
function mixed(): Node[] {
  const out: Node[] = [];
  const walk = (n: Node | string | null) => {
    if (n === null || typeof n === "string") return;
    if (n.type === "Text") {
      const t = textOf(n);
      if (/[\u0600-\u06FF]/.test(t) && /[A-Za-z]/.test(t)) out.push(n);
      return;
    }
    (n.children ?? []).forEach(walk);
  };
  const tree = screen.toJSON() as unknown as Node | Node[];
  (Array.isArray(tree) ? tree : [tree]).forEach(walk);
  return out;
}

async function open(number: number) {
  mockParams.number = String(number);
  await render(<LessonDetail />);
}

describe("the first page of a lesson", () => {
  it("Book 2, Lesson 1 says which lesson it is, what it teaches and how many words", async () => {
    await open(24);
    expect(lines()).toEqual(["Back", "Book 2, Lesson 1", "الدَّرْسُ الأَوَّلُ", "إِنَّ and its sisters.", "41 new words.", "Next"]);
    expect(screen.queryByText("Lesson one")).toBeNull();
    expect(screen.queryByText("From the book")).toBeNull();
  });

  it("sets a topic that starts with Arabic left to right, centred", async () => {
    await open(24);
    const [topic] = mixed();
    const style = StyleSheet.flatten(topic.props.style as never) as Record<string, unknown>;
    expect(style.writingDirection).toBe("ltr");
    expect(style.textAlign).toBe("center");
    expect(style.letterSpacing).toBe(0);
    expect(textOf(topic)).toBe(`${LRM}إِنَّ${LRM} and its sisters.`);
  });

  it("a revision lesson is one page: no pager, no words, no drill", async () => {
    await open(31);
    expect(lines()).toEqual([
      "Back",
      "Book 2, Lesson 8",
      "الدَّرْسُ الثَّامِنُ",
      "A revision lesson. No new words.",
      "It goes over the madi with every pronoun except the dual, which comes in Lesson 30.",
    ]);
    expect(screen.queryByText("Next")).toBeNull();
    expect(screen.queryByText("Drill this lesson")).toBeNull();
  });

  it("Book 1, Lesson 1 opens on its hand-made summary", async () => {
    await open(1);
    expect(lines()).toEqual(["Back", "Book 1, Lesson 1", "الدَّرْسُ الأَوَّلُ", "Naming things, and asking what something is.", "32 new words.", "Next"]);
  });
});

describe("paging", () => {
  it("Book 2, Lesson 1: the explanation in order, then the words, and back again", async () => {
    await open(24);
    await fireEvent.press(screen.getByText("Next"));
    /* Past the first page a small heading names the lesson. */
    expect(lines().slice(0, 4)).toEqual([
      "Back",
      "الدَّرْسُ الأَوَّلُ",
      "Book 2, Lesson 1",
      "Arabic has two sentence types, nominal (الجُمْلَةُ الاسْمِيَّةُ, starts with a noun) and verbal (الجُمْلَةُ الفِعْلِيَّةُ, starts with a verb). In a nominal sentence the first part is the mubtada and the second the khabar.",
    ]);
    for (const node of mixed()) {
      expect((StyleSheet.flatten(node.props.style as never) as Record<string, unknown>).writingDirection).toBe("ltr");
    }
    await fireEvent.press(screen.getByText("Next"));
    await fireEvent.press(screen.getByText("Next"));
    await fireEvent.press(screen.getByText("Next"));
    expect(screen.getByText("41 words")).toBeTruthy();
    expect(screen.queryByText("Next")).toBeNull();
    await fireEvent.press(screen.getAllByText("Back")[1]);
    expect(screen.getByText("Next")).toBeTruthy();
    expect(lines()[3].startsWith("أَمْ means or, but only in a question")).toBe(true);
  });

  it("Book 1, Lesson 1: summary, three ideas, the book's note, the words, the drill", async () => {
    await open(1);
    await fireEvent.press(screen.getByText("Next"));
    expect(screen.getByText("Arabic has no word for “is”.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Next"));
    await fireEvent.press(screen.getByText("Next"));
    await fireEvent.press(screen.getByText("Next"));
    expect(screen.getByText("From the book")).toBeTruthy();
    expect(lines()).toContain('هٰذَا "this". Arabic has no copula, so هٰذَا بَيْتٌ is a complete sentence. Tanwin (the -n ending) is the indefinite article. The particle أ at the front turns a statement into a question.');
    await fireEvent.press(screen.getByText("Next"));
    expect(screen.getByText("32 words")).toBeTruthy();
    expect(screen.getByText("Drill this lesson")).toBeTruthy();
    expect(screen.queryByText("Next")).toBeNull();
  });

  it.each(Array.from({ length: 54 }, (_, i) => i + 1))("lesson %i walks from its first page to its last", async (n) => {
    await open(n);
    expect(lines()[1]).toMatch(/^Book [12], Lesson \d+$/);
    let pressed = 0;
    while (screen.queryByText("Next")) {
      await fireEvent.press(screen.getByText("Next"));
      pressed += 1;
      if (pressed >= 12) throw new Error(`lesson ${n} never ends: ${lines().join(" | ")}`);
      /* No page is blank: something is always under the heading. */
      expect(lines().length).toBeGreaterThan(4);
    }
    const revision = [31, 36, 45].includes(n);
    expect(screen.queryByText(/^\d+ words?$/) !== null).toBe(!revision);
    expect(screen.queryByText("Drill this lesson") !== null).toBe(n === 1);
    expect(pressed === 0).toBe(revision);
  });
});

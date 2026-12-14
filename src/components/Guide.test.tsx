import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { GuideHost } from "@/components/Guide";
import { GUIDES } from "@/components/guides";
import { offlineMoment } from "@/components/OfflinePrompt";
import { spot, useGuide } from "@/lib/guide";
import { claimOverlay, releaseOverlay } from "@/lib/overlay";
import { usePrefs } from "@/state/prefs";

jest.mock("expo-router", () => ({ usePathname: () => "/today", useRouter: () => ({ push: jest.fn() }) }));

/* A stand-in control that reports where it is, as a mounted view would. */
const at = (y: number) => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(24, y, 200, 48) });

describe("page guide overlay", () => {
  it("walks the on-screen steps, skipping a missing control, then puts itself away", async () => {
    usePrefs.setState({ tipsSeen: [] });
    /* learn.course is not mounted, so the guide has two steps. */
    spot("learn.ring")(at(200) as never);
    spot("learn.begin")(at(500) as never);
    expect(claimOverlay("guide")).toBe(true);

    await render(<GuideHost />);
    await act(async () => useGuide.getState().show("learn"));

    expect(await screen.findByText(GUIDES.learn[0].line)).toBeTruthy();
    expect(usePrefs.getState().tipsSeen).toContain("learn");
    expect(screen.queryByText(GUIDES.learn[2].line)).toBeNull();

    await fireEvent.press(screen.getByText("Next"));
    expect(screen.getByText(GUIDES.learn[1].line)).toBeTruthy();

    await fireEvent.press(screen.getByText("Done"));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 260));
    });
    expect(useGuide.getState().open).toBeNull();
    expect(screen.queryByText(GUIDES.learn[1].line)).toBeNull();
    /* The overlay is free again for the offline question. */
    expect(claimOverlay("offline")).toBe(true);
    releaseOverlay("offline");
  });

  it("shows nothing, and marks nothing seen, when no control is on screen", async () => {
    usePrefs.setState({ tipsSeen: [] });
    await render(<GuideHost />);
    await act(async () => useGuide.getState().show("barakah"));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
    expect(useGuide.getState().open).toBeNull();
    expect(usePrefs.getState().tipsSeen).not.toContain("barakah");
  });
});

describe("offline question timing", () => {
  it("waits for the reader guide, then a second reader visit or a recitation", () => {
    expect(offlineMoment({ readerGuideSeen: false, readerOpens: 5, played: true })).toBe(false);
    expect(offlineMoment({ readerGuideSeen: true, readerOpens: 1, played: false })).toBe(false);
    expect(offlineMoment({ readerGuideSeen: true, readerOpens: 2, played: false })).toBe(true);
    expect(offlineMoment({ readerGuideSeen: true, readerOpens: 1, played: true })).toBe(true);
  });
});

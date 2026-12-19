import type { ReactNode } from "react";
import { Text as RNText, View, type TextStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Line, Path, Rect, Stop } from "react-native-svg";

import { hijriDate } from "@/lib/time";
import { momentAt } from "@/prayer/timeline";
import { asrFor, methodFor, PRAYER_NAMES } from "@/prayer/times";
import { usePrayer } from "@/state/prayer";
import { WIDGET_LOOKS, WIDGET_SKIES, withAlpha, type WidgetSky } from "@/theme/tokens";
import { arabicStyles, FONTS } from "@/theme/typography";

import type { PrayerProps } from "./layouts";
import { chosenSky, type WidgetStyle } from "./style";

/*
  Pictures of the widgets, drawn in the app (owner, 19 Dec, for the
  announcement). The real widgets are SwiftUI drawn by the widget extension
  and cannot be shown inside the app, so these follow their layouts by hand:
  the same words, places and colours (the colours are the widget tokens).
  They show the phone's own city and times when a place is set.
*/

const ARABIC = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];

/* What the pictures show now: the real times, or an example day before a place is set. */
export function mockMoment(now: number): PrayerProps {
  const st = usePrayer.getState();
  if (st.place) {
    try {
      return momentAt(st.place, st.method ?? methodFor(st.place.country), st.asr ?? asrFor(st.place.country), now);
    } catch {
      /* Fall through to the example. */
    }
  }
  const d = new Date(now);
  const at = (h: number, m: number, plus = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus, h, m).getTime();
  const times = [at(5, 42), at(12, 8), at(14, 32), at(16, 50), at(18, 10)];
  let next = times.findIndex((t) => t > now);
  const nextAt = next < 0 ? at(5, 42, 1) : times[next];
  if (next < 0) next = 0;
  const current = nextAt === times[next] ? next - 1 : 4;
  const sky = WIDGET_SKIES[current + 1] ?? WIDGET_SKIES[0];
  return {
    place: "Your city",
    names: [...PRAYER_NAMES],
    arabic: ARABIC,
    times,
    current: current === 4 ? -1 : current,
    next,
    nextAt,
    prevAt: now,
    sky: { top: sky.top, low: sky.low, ink: sky.ink, soft: sky.soft, glow: sky.glow },
    looks: {},
    hijri: hijriDate(d) ?? "",
  };
}

/* The colours a picture wears: the ones chosen in the app, or the sky of its hour. */
export function mockSky(m: PrayerProps, pick: string | null, style?: WidgetStyle | null): WidgetSky {
  return (chosenSky(pick, style) || m.sky) as WidgetSky;
}

/* The moment as the design shows it: Arabic names when asked. */
export function mockDressed(m: PrayerProps, style?: WidgetStyle | null): PrayerProps {
  return style?.arabic && m.arabic && m.arabic.length === m.names.length ? { ...m, names: [...m.arabic] } : m;
}

export function clock(t: number): string {
  try {
    return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    const d = new Date(t);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
}

export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

function T({ children, style }: { children: string; style: TextStyle }) {
  /* A picture of a widget: its text does not grow with the phone's text size, as the real one's would not here. */
  return (
    <RNText allowFontScaling={false} numberOfLines={1} style={style}>
      {children}
    </RNText>
  );
}

function SkyFill({ sky, style, hour = 0 }: { sky: WidgetSky; style?: WidgetStyle | null; /* The prayer in focus, for the Hour mark. */ hour?: number }) {
  const blend = style?.blend ?? "fade";
  const id = `mock${sky.top}${sky.low}${blend}`.replace(/#/g, "");
  return (
    <>
      <Svg style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2={blend === "slant" ? "1" : "0"} y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={blend === "solid" ? sky.top : sky.low} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="1" height="1" fill={`url(#${id})`} />
      </Svg>
      {style?.motif && style.motif !== "none" ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", opacity: style.strong ? 0.26 : 0.13 }}>
          <Motif kind={style.motif} color={sky.glow} hour={hour} />
        </View>
      ) : null}
    </>
  );
}

/* The large faint mark behind a widget's text, sized to the widget's height. */
function Motif({ kind, color, hour }: { kind: string; color: string; hour: number }) {
  if (kind === "hour") {
    return (
      <View style={{ height: "74%", aspectRatio: 1, alignItems: "center", justifyContent: "center" }}>
        <HourGlyph i={hour} color={color} size={120} />
      </View>
    );
  }
  if (kind === "star") {
    return (
      <Svg height="74%" style={{ aspectRatio: 1 }} viewBox="0 0 24 24">
        <Path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" fill={color} />
      </Svg>
    );
  }
  if (kind === "night") {
    return (
      <Svg height="74%" style={{ aspectRatio: 1 }} viewBox="0 0 24 24">
        <Path d="M17 15.5A7.5 7.5 0 0 1 8.5 5a7.5 7.5 0 1 0 8.5 10.5z" fill={color} />
        <Path d="M18 3l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" fill={color} />
        <Path d="M21 9l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5z" fill={color} />
      </Svg>
    );
  }
  if (kind === "stars") {
    const star = "M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z";
    return (
      <Svg height="74%" style={{ aspectRatio: 1 }} viewBox="0 0 24 24">
        <Path d={star} fill={color} />
        <Path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" fill={color} />
        <Path d="M5.5 2.5l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9L3 5l1.9-.6z" fill={color} />
      </Svg>
    );
  }
  if (kind === "crescent") {
    return (
      <Svg height="74%" style={{ aspectRatio: 1 }} viewBox="0 0 24 24">
        <Path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill={color} />
      </Svg>
    );
  }
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <Svg height="74%" style={{ aspectRatio: 1 }} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="4.6" fill={color} />
      {rays.map((a) => {
        const r = (a * Math.PI) / 180;
        return <Line key={a} x1={12 + Math.cos(r) * 7.4} y1={12 + Math.sin(r) * 7.4} x2={12 + Math.cos(r) * 10.2} y2={12 + Math.sin(r) * 10.2} stroke={color} strokeWidth="1.8" strokeLinecap="round" />;
      })}
    </Svg>
  );
}

/* Brightness of a colour, 0 to 255. */
function bright(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
}

/*
  A widget's card, as glass (owner, 19 Dec: "make the models look more
  glassier"): it stands off the page on a soft shadow, light falls across
  its top, and a bright hairline runs round its edge. Plain views and one
  gradient, so it can fade and move like any other picture.
*/
function Card({ label, w, h, r, sky, children }: { label: string; w: number; h: number; r: number; sky: WidgetSky; children: ReactNode }) {
  const dark = bright(sky.top) < 140;
  const light = dark ? sky.ink : sky.top;
  const id = `gloss${light}`.replace(/#/g, "");
  return (
    <View accessible accessibilityLabel={label} style={{ width: w, height: h, borderRadius: r, shadowColor: dark ? sky.top : sky.ink, shadowOpacity: 0.34, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 8 }}>
      <View style={{ flex: 1, borderRadius: r, overflow: "hidden" }}>
        {children}
        <Svg pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
              <Stop offset="0" stopColor={light} stopOpacity={dark ? 0.3 : 0.7} />
              <Stop offset="0.42" stopColor={light} stopOpacity={dark ? 0.05 : 0.12} />
              <Stop offset="1" stopColor={light} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="1" height="1" fill={`url(#${id})`} />
        </Svg>
        <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: r, borderWidth: 1, borderColor: withAlpha(sky.ink, dark ? 0.26 : 0.12) }} />
      </View>
    </View>
  );
}

/* A small sun, or a crescent for the night prayers. */
function HourGlyph({ i, color, size }: { i: number; color: string; size: number }) {
  if (i === 4) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill={color} />
      </Svg>
    );
  }
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="4.6" fill={color} />
      {rays.map((a) => {
        const r = (a * Math.PI) / 180;
        return <Line key={a} x1={12 + Math.cos(r) * 7.4} y1={12 + Math.sin(r) * 7.4} x2={12 + Math.cos(r) * 10.2} y2={12 + Math.sin(r) * 10.2} stroke={color} strokeWidth="1.8" strokeLinecap="round" />;
      })}
    </Svg>
  );
}

function Dots({ m, sky, marks, k }: { m: PrayerProps; sky: WidgetSky; marks: number[]; k: number }) {
  const d = Math.round(17 * k);
  return (
    <View style={{ flexDirection: "row", gap: Math.round(9 * k) }}>
      {m.names.map((n, i) => {
        const done = (marks[i] ?? 0) >= 1;
        const focus = i === m.next;
        return (
          <View
            key={n}
            style={{
              width: d,
              height: d,
              borderRadius: d / 2,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: done ? withAlpha(sky.ink, 0.9) : focus ? withAlpha(sky.glow, 0.5) : withAlpha(sky.ink, 0.18),
            }}
          >
            {done ? (
              <Svg width={d * 0.6} height={d * 0.6} viewBox="0 0 24 24">
                <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={sky.top} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

type Shown = { m: PrayerProps; sky: WidgetSky; now: number; style?: WidgetStyle | null };

/* The name, "in 1:51:42" under it, centred, as on the widget. */
/* The letters chosen in the studio, as near as the app can draw them. */
export function letters(font: string | undefined, fallback: "rounded" | "serif" = "rounded"): TextStyle {
  const f = font ?? fallback;
  if (f === "serif") return { fontFamily: "Georgia", fontWeight: "700" };
  if (f === "default") return { fontWeight: "700" };
  return { fontFamily: FONTS.uiMedium };
}

function NextBlock({ m, sky, now, k, style, size = 28 }: Shown & { k: number; size?: number }) {
  const face = letters(style?.font);
  const name = size * (style?.big ? 1.17 : 1);
  return (
    <View style={{ alignItems: "center" }}>
      <T style={{ ...face, fontSize: name * k, color: sky.ink }}>{m.names[m.next]}</T>
      {style?.hideCount ? null : <T style={{ ...face, fontSize: 15 * k, color: sky.glow, fontVariant: ["tabular-nums"] }}>{`in ${countdown(m.nextAt - now)}`}</T>}
      {style?.hijri && m.hijri ? <T style={{ fontFamily: FONTS.uiRegular, fontSize: 10.5 * k, color: sky.soft }}>{m.hijri}</T> : null}
    </View>
  );
}

function PlaceRow({ m, sky, k, bare, noIcon }: { m: PrayerProps; sky: WidgetSky; k: number; bare?: boolean; noIcon?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 * k, minHeight: 14 * k }}>
      {noIcon ? null : <HourGlyph i={m.next} color={sky.glow} size={14 * k} />}
      {bare ? null : <T style={{ fontFamily: FONTS.uiMedium, fontSize: 10.5 * k, letterSpacing: 0.6, color: sky.soft }}>{(m.place || "").toUpperCase()}</T>}
    </View>
  );
}

/* The day's five times, the next in the glow colour. */
function Times({ m, sky, k }: { m: PrayerProps; sky: WidgetSky; k: number }) {
  return (
    <View style={{ alignItems: "flex-end", gap: 4 * k }}>
      {m.names.map((n, i) => {
        const focus = i === m.next;
        const style: TextStyle = { fontFamily: focus ? FONTS.uiMedium : FONTS.uiRegular, fontSize: 13.5 * k, color: focus ? sky.glow : sky.ink, opacity: focus ? 1 : 0.85, fontVariant: ["tabular-nums"] };
        return (
          <View key={n} style={{ flexDirection: "row", gap: 10 * k }}>
            <T style={style}>{n}</T>
            <T style={{ ...style, minWidth: 62 * k, textAlign: "right" }}>{clock(m.times[i] ?? m.nextAt)}</T>
          </View>
        );
      })}
    </View>
  );
}

/* Prayer times, medium: the next prayer over the dots, the day's times on the right. */
export function MockMedium({ m, sky, now, w, marks, style }: Shown & { w: number; marks: number[] }) {
  const k = w / 330;
  return (
    <Card label={`Prayer times widget. ${m.names[m.next]} at ${clock(m.nextAt)}`} w={w} h={w * 0.47} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} hour={m.next} />
      {style?.hideList ? (
        /* Without the list: the next prayer alone, centred and larger. */
        <View style={{ flex: 1, padding: 15 * k }}>
          <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 * k }}>
            <NextBlock m={m} sky={sky} now={now} k={k} style={style} size={36} />
            {style?.hideDots ? null : <Dots m={m} sky={sky} marks={marks} k={k} />}
          </View>
        </View>
      ) : style?.hideNext ? (
        /* Without the next prayer: the day's times alone, centred. */
        <View style={{ flex: 1, padding: 15 * k }}>
          <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Times m={m} sky={sky} k={k} />
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, flexDirection: "row", padding: 15 * k }}>
          <View style={{ justifyContent: "space-between" }}>
            <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />
            <View style={{ alignItems: "center", gap: 7 * k }}>
              <NextBlock m={m} sky={sky} now={now} k={k} style={style} />
              {style?.hideDots ? null : <Dots m={m} sky={sky} marks={marks} k={k} />}
            </View>
          </View>
          <View style={{ flex: 1, alignItems: "flex-end", justifyContent: "center" }}>
            <Times m={m} sky={sky} k={k} />
          </View>
        </View>
      )}
    </Card>
  );
}

/* Prayer times, small: the next prayer, its time, the countdown and the dots. */
export function MockSmall({ m, sky, now, w, marks, style }: Shown & { w: number; marks: number[] }) {
  const k = w / 158;
  return (
    <Card label="Small prayer times widget" w={w} h={w} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} hour={m.next} />
      <View style={{ flex: 1, padding: 14 * k, justifyContent: "space-between" }}>
        <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />
        <View style={{ alignItems: "center", gap: 2 * k }}>
          <NextBlock m={m} sky={sky} now={now} k={k * 0.92} style={style} />
          <T style={{ fontFamily: FONTS.uiRegular, fontSize: 12 * k, color: sky.soft }}>{clock(m.nextAt)}</T>
        </View>
        <View style={{ alignItems: "center", minHeight: 14 * k }}>{style?.hideDots ? null : <Dots m={m} sky={sky} marks={marks} k={k * 0.82} />}</View>
      </View>
    </Card>
  );
}

/* Prayer sky: the next prayer's name in Arabic, large, with its countdown. */
export function MockSky({ m, sky, now, w, h, style }: Shown & { w: number; h?: number }) {
  const k = Math.min(w, h ?? w) / 158;
  return (
    <Card label="Prayer sky widget" w={w} h={h ?? w} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} hour={m.next} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 10 * k }}>
        {style?.hideIcon ? null : <HourGlyph i={m.next} color={sky.glow} size={18 * k} />}
        {/* Arabic alone in its node, no tracking (the rules in components/Arabic.tsx). */}
        <RNText allowFontScaling={false} numberOfLines={1} style={{ fontFamily: arabicStyles.title.fontFamily, fontSize: 38 * k, lineHeight: 38 * k * 1.8, color: sky.ink, writingDirection: "rtl", textAlign: "center" }}>
          {(m.arabic && m.arabic[m.next]) || ARABIC[m.next]}
        </RNText>
        {/* The English name always: this widget already carries the Arabic one above. */}
        {style?.hideSub ? null : <T style={{ fontFamily: FONTS.uiRegular, fontSize: 12 * k, color: sky.soft }}>{`${PRAYER_NAMES[m.next] ?? ""} at ${clock(m.nextAt)}`}</T>}
        {style?.hideCount ? null : <T style={{ fontFamily: FONTS.uiMedium, fontSize: 18 * k, color: sky.glow, fontVariant: ["tabular-nums"] }}>{countdown(m.nextAt - now)}</T>}
      </View>
    </Card>
  );
}

/* A Lock Screen, with the three widgets it can carry: the line by the date, the rectangle and the circle. */
export function MockLock({ m, now, w, h, style }: { m: PrayerProps; now: number; w: number; h: number; /* The shared design, where the Lock Screen choices live. */ style?: WidgetStyle | null }) {
  const sky = WIDGET_LOOKS.ink;
  const name = m.names[m.next];
  const top = style?.lockTop ?? "hijri";
  const first = top === "none" ? "" : top === "city" ? m.place || m.hijri : top === "both" ? [m.hijri, m.place].filter(Boolean).join(", ") : m.hijri || "Today";
  const inline = style?.lockInline === "hijri" && m.hijri ? `${m.hijri}, ${name} ${clock(m.nextAt)}` : style?.lockInline === "city" && m.place ? `${m.place}, ${name} ${clock(m.nextAt)}` : `${name} at ${clock(m.nextAt)}`;
  const circle = style?.lockCircle ?? "time";
  const k = w / 330;
  const glass = withAlpha(sky.ink, 0.14);
  return (
    <Card label="Lock Screen widgets: the next prayer by the date, a card with the countdown, and a small circle" w={w} h={h} r={30 * k} sky={sky}>
      <SkyFill sky={sky} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 * k, padding: 14 * k }}>
        <T style={{ fontFamily: FONTS.uiMedium, fontSize: 13 * k, color: sky.ink, opacity: 0.9 }}>{inline}</T>
        <T style={{ fontFamily: FONTS.uiMedium, fontSize: 62 * k, lineHeight: 66 * k, color: sky.ink, fontVariant: ["tabular-nums"] }}>{clock(now).replace(/\s?[AP]M$/i, "")}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 * k, marginTop: 4 * k }}>
          <View style={{ backgroundColor: glass, borderRadius: 14 * k, paddingVertical: 9 * k, paddingHorizontal: 14 * k, minWidth: 168 * k }}>
            {first ? <T style={{ fontFamily: FONTS.uiRegular, fontSize: 11.5 * k, color: sky.soft }}>{first}</T> : null}
            {style?.lockArabic && m.arabic && m.arabic[m.next] ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 * k }}>
                <RNText allowFontScaling={false} numberOfLines={1} style={{ fontFamily: arabicStyles.title.fontFamily, fontSize: 16 * k, lineHeight: 16 * k * 1.7, color: sky.ink, writingDirection: "rtl" }}>
                  {m.arabic[m.next]}
                </RNText>
                <T style={{ fontFamily: FONTS.uiMedium, fontSize: 15 * k, color: sky.ink }}>{clock(m.nextAt)}</T>
              </View>
            ) : (
              <T style={{ fontFamily: FONTS.uiMedium, fontSize: 15 * k, color: sky.ink }}>{`${name} at ${clock(m.nextAt)}`}</T>
            )}
            {style?.lockNoCount ? null : <T style={{ fontFamily: FONTS.uiMedium, fontSize: 13 * k, color: sky.glow, fontVariant: ["tabular-nums"] }}>{countdown(m.nextAt - now)}</T>}
          </View>
          <View style={{ width: 62 * k, height: 62 * k, borderRadius: 31 * k, backgroundColor: glass, alignItems: "center", justifyContent: "center" }}>
            <HourGlyph i={m.next} color={sky.ink} size={(circle === "symbol" ? 24 : 15) * k} />
            {circle === "symbol" ? (
              <T style={{ fontFamily: FONTS.uiMedium, fontSize: 10.5 * k, color: sky.ink }}>{name}</T>
            ) : circle === "count" ? (
              <T style={{ fontFamily: FONTS.uiMedium, fontSize: 10 * k, color: sky.ink, fontVariant: ["tabular-nums"] }}>{countdown(m.nextAt - now)}</T>
            ) : (
              <T style={{ fontFamily: FONTS.uiMedium, fontSize: 11.5 * k, color: sky.ink }}>{clock(m.nextAt).replace(/\s?[AP]M$/i, "")}</T>
            )}
          </View>
        </View>
      </View>
    </Card>
  );
}

/* The daily hadith's Home Screen card: the saying centred, its source under it. */
export function MockHadith({ text, source, sky, w, h, style }: { text: string; source: string; sky: WidgetSky; w: number; h: number; style?: WidgetStyle | null }) {
  const k = w / 330;
  return (
    <Card label={`Daily hadith widget. ${text} ${source}`} w={w} h={h} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 * k, padding: 16 * k }}>
        {style?.hideTitle ? null : <T style={{ fontFamily: FONTS.uiMedium, fontSize: 10 * k, letterSpacing: 0.6, color: sky.glow }}>HADITH OF THE DAY</T>}
        <RNText allowFontScaling={false} numberOfLines={4} style={{ ...letters(style?.font, "serif"), fontSize: (text.length <= 40 ? 20 : text.length <= 70 ? 17 : 15) * k, lineHeight: (text.length <= 40 ? 26 : text.length <= 70 ? 22 : 20) * k, color: sky.ink, textAlign: "center" }}>
          {text}
        </RNText>
        {style?.hideSource ? null : <T style={{ fontFamily: FONTS.uiRegular, fontSize: 10.5 * k, color: sky.soft }}>{source}</T>}
      </View>
    </Card>
  );
}

/* A round swatch of a look: its sky above, its lower sky below, its glow in the middle. */
export function LookSwatch({ sky, size }: { sky: WidgetSky; size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      <SkyFill sky={sky} />
      <View style={{ width: size * 0.26, height: size * 0.26, borderRadius: size * 0.13, backgroundColor: sky.glow }} />
    </View>
  );
}

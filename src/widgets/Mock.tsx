import type { ReactNode } from "react";
import { Text as RNText, View, type TextStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Line, Path, Rect, Stop } from "react-native-svg";

import { hijriDate } from "@/lib/time";
import { momentAt } from "@/prayer/timeline";
import { asrFor, methodFor, PRAYER_NAMES } from "@/prayer/times";
import { usePrayer } from "@/state/prayer";
import { WIDGET_PAINTS, WIDGET_SKIES, withAlpha, type WidgetSky } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import type { AyahWidgetProps, MapWidgetProps, PrayerProps } from "./layouts";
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

/*
  A widget's card: its rounded shape and nothing else, as on the Home
  Screen. It once had a shadow, a sheen and a bright edge (for "glassier"),
  but the owner saw a shaded box round the widget that the real one does
  not have (19 Dec), so the pictures now match the widget itself.
*/
function Card({ label, w, h, r, children }: { label: string; w: number; h: number; r: number; sky?: WidgetSky; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={label} style={{ width: w, height: h, borderRadius: r, overflow: "hidden" }}>
      {children}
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

/*
  The wide widget's dots, as it draws them (layouts.tsx tapDots): each in a
  28 wide cell, 18 across; marked ones full with a tick, late ones a ring
  with the lower half filled, the next in the glow colour.
*/
function TapDots({ m, sky, marks, k }: { m: PrayerProps; sky: WidgetSky; marks: number[]; k: number }) {
  const d = 18 * k;
  return (
    <View style={{ flexDirection: "row", height: 24 * k, alignItems: "center" }}>
      {m.names.map((n, i) => {
        const v = marks[i] ?? 0;
        const done = v >= 1;
        const late = v > 0 && !done;
        const focus = i === m.next;
        return (
          <View key={n} style={{ width: 28 * k, alignItems: "center", justifyContent: "center" }}>
            {late ? (
              <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: 1.6 * k, borderColor: withAlpha(sky.ink, 0.9), overflow: "hidden", justifyContent: "flex-end" }}>
                <View style={{ height: "50%", backgroundColor: withAlpha(sky.ink, 0.9) }} />
              </View>
            ) : (
              <View style={{ width: d, height: d, borderRadius: d / 2, alignItems: "center", justifyContent: "center", backgroundColor: done ? withAlpha(sky.ink, 0.9) : focus ? withAlpha(sky.glow, 0.45) : withAlpha(sky.ink, 0.18) }}>
                {done ? (
                  <Svg width={10 * k} height={10 * k} viewBox="0 0 24 24">
                    <Path d="M4 12.5l5 5L20 6.5" stroke={sky.top} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                ) : null}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

/* The small widget's dots: 7 across, the next in the glow colour, begun ones full, the rest faint. */
function SmallDots({ m, sky, k }: { m: PrayerProps; sky: WidgetSky; k: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 * k }}>
      {m.names.map((n, i) => (
        <View key={n} style={{ width: 7 * k, height: 7 * k, borderRadius: 3.5 * k, backgroundColor: i === m.next ? sky.glow : sky.ink, opacity: i === m.next ? 1 : i <= m.current ? 0.9 : 0.28 }} />
      ))}
    </View>
  );
}

type Shown = { m: PrayerProps; sky: WidgetSky; now: number; style?: WidgetStyle | null };

/*
  The letters chosen in the studio. The widget is drawn by iOS in its own
  system faces (rounded unless another is chosen), so the pictures ask for
  the same faces by their system names.
*/
export function letters(font: string | undefined, fallback: "rounded" | "serif" = "rounded"): TextStyle {
  const f = font ?? fallback;
  if (f === "serif") return { fontFamily: "ui-serif", fontWeight: "700" };
  if (f === "default") return { fontWeight: "700" };
  return { fontFamily: "ui-rounded", fontWeight: "700" };
}

/* The name, then (small only) its time, then "in 1:51:42", centred, as on the widget. */
function NextBlock({ m, sky, now, k, style, size, time = false }: Shown & { k: number; size: number; time?: boolean }) {
  const face = letters(style?.font);
  return (
    <View style={{ alignItems: "center", gap: 2 * k }}>
      <T style={{ ...face, fontSize: size * k, color: sky.ink }}>{m.names[m.next]}</T>
      {time ? <T style={{ fontSize: 13 * k, fontWeight: "500", color: sky.soft }}>{clock(m.nextAt)}</T> : null}
      {style?.hideCount ? null : (
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 5 * k }}>
          <T style={{ fontSize: 16 * k, fontWeight: "600", color: sky.glow }}>in</T>
          <T style={{ ...face, fontSize: 16 * k, color: sky.glow, fontVariant: ["tabular-nums"] }}>{countdown(m.nextAt - now)}</T>
        </View>
      )}
      {style?.hijri && m.hijri ? <T style={{ fontSize: 11 * k, fontWeight: "500", color: sky.soft }}>{m.hijri}</T> : null}
    </View>
  );
}

function PlaceRow({ m, sky, k, bare, noIcon }: { m: PrayerProps; sky: WidgetSky; k: number; bare?: boolean; noIcon?: boolean }) {
  if (bare && noIcon) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 * k, minHeight: 14 * k }}>
      {noIcon ? null : <HourGlyph i={m.next} color={sky.glow} size={13 * k} />}
      {bare ? null : <T style={{ fontSize: 11 * k, fontWeight: "600", color: sky.soft }}>{(m.place || "").toUpperCase()}</T>}
    </View>
  );
}

/* The day's five times, the next in the glow colour, those begun fainter. */
function Times({ m, sky, k }: { m: PrayerProps; sky: WidgetSky; k: number }) {
  return (
    <View style={{ alignItems: "flex-end", gap: 5 * k }}>
      {m.names.map((n, i) => {
        const focus = i === m.next;
        const style: TextStyle = { fontSize: 14 * k, fontWeight: focus ? "700" : "400", color: focus ? sky.glow : sky.ink, fontVariant: ["tabular-nums"] };
        return (
          <View key={n} style={{ flexDirection: "row", gap: 10 * k, opacity: focus ? 1 : i <= m.current ? 0.55 : 0.85 }}>
            <T style={style}>{n}</T>
            <T style={style}>{clock(m.times[i] ?? m.nextAt)}</T>
          </View>
        );
      })}
    </View>
  );
}

/* Prayer times, medium, laid out as layouts.tsx lays it: the next prayer over the dots on the left, the day's times on the right. */
export function MockMedium({ m, sky, now, w, marks, style }: Shown & { w: number; marks: number[] }) {
  const k = w / 330;
  const place = <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />;
  return (
    <Card label={`Prayer times widget. ${m.names[m.next]} at ${clock(m.nextAt)}`} w={w} h={w * 0.47} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} hour={m.next} />
      {style?.hideList ? (
        /* Without the list: the next prayer alone, centred and larger. */
        <View style={{ flex: 1, padding: 16 * k }}>
          {place}
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 * k }}>
            <NextBlock m={m} sky={sky} now={now} k={k} style={style} size={style?.big ? 44 : 38} />
            {style?.hideDots ? null : <TapDots m={m} sky={sky} marks={marks} k={k} />}
          </View>
        </View>
      ) : style?.hideNext ? (
        /* Without the next prayer: the day's times alone, centred. */
        <View style={{ flex: 1, padding: 16 * k }}>
          {place}
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Times m={m} sky={sky} k={k} />
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", padding: 16 * k, gap: 14 * k }}>
          <View style={{ alignSelf: "stretch", alignItems: "flex-start", justifyContent: "space-between" }}>
            {place ?? <View />}
            <View style={{ alignItems: "center", gap: 6 * k }}>
              <NextBlock m={m} sky={sky} now={now} k={k} style={style} size={style?.big ? 35 : 30} />
              {style?.hideDots ? null : <TapDots m={m} sky={sky} marks={marks} k={k} />}
            </View>
          </View>
          <View style={{ flex: 1 }} />
          <Times m={m} sky={sky} k={k} />
        </View>
      )}
    </Card>
  );
}

/* Prayer times, small, as layouts.tsx lays it: the place, the next prayer to the left, and the day's dots under it. */
export function MockSmall({ m, sky, now, w, style }: Shown & { w: number; marks?: number[] }) {
  const k = w / 158;
  return (
    <Card label="Small prayer times widget" w={w} h={w} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} hour={m.next} />
      {style?.left ? (
        <View style={{ flex: 1, padding: 15 * k, gap: 8 * k }}>
          <View style={{ flex: 1, alignItems: "flex-start", justifyContent: "space-between" }}>
            <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />
            <NextBlock m={m} sky={sky} now={now} k={k} style={style} size={30} time />
          </View>
          {style?.hideDots ? null : <SmallDots m={m} sky={sky} k={k} />}
        </View>
      ) : (
        /* Centered, as the real widget is unless the left edge is chosen. */
        <View style={{ flex: 1, padding: 15 * k, alignItems: "center", justifyContent: "space-between" }}>
          <PlaceRow m={m} sky={sky} k={k} bare={style?.hidePlace} noIcon={style?.hideIcon} />
          <NextBlock m={m} sky={sky} now={now} k={k} style={style} size={30} time />
          {style?.hideDots ? <View /> : <SmallDots m={m} sky={sky} k={k} />}
        </View>
      )}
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
        <RNText allowFontScaling={false} numberOfLines={1} style={{ fontSize: 38 * k, lineHeight: 38 * k * 1.5, fontWeight: "600", color: sky.ink, writingDirection: "rtl", textAlign: "center" }}>
          {(m.arabic && m.arabic[m.next]) || ARABIC[m.next]}
        </RNText>
        {/* The English name always: this widget already carries the Arabic one above. */}
        {style?.hideSub ? null : <T style={{ fontSize: 13 * k, fontWeight: "500", color: sky.soft }}>{`${PRAYER_NAMES[m.next] ?? ""} ${clock(m.nextAt)}`}</T>}
        {style?.hideCount ? null : <T style={{ fontFamily: "ui-rounded", fontWeight: "700", fontSize: 18 * k, color: sky.glow, fontVariant: ["tabular-nums"] }}>{countdown(m.nextAt - now)}</T>}
      </View>
    </Card>
  );
}

/* "1 hr, 51 min", as iOS writes a relative time on the Lock Screen. */
function relative(ms: number): string {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h} hr, ${m} min` : `${m} min`;
}

/*
  A Lock Screen as iOS draws it (owner, 19 Dec: "make it look like an actual
  lock screen"): the date with the one line widget beside it, the large
  clock, and under it the card and the circle, in the Lock Screen's
  white. Tall, it is the whole screen, with the torch and camera buttons
  and the bar at the bottom; short (in the studio), the top of one.
*/
export function MockLock({ m, now, w, h, style }: { m: PrayerProps; now: number; w: number; h: number; /* The shared design, where the Lock Screen choices live. */ style?: WidgetStyle | null }) {
  const wall = WIDGET_SKIES[0];
  const ink = wall.ink;
  const tall = h > w * 1.4;
  const u = tall ? w / 390 : Math.min(w / 390, h / 250) * 1.15;
  /* As the real Lock Screen widgets: by the clock alone, the next thing to come, sunrise included (owner, 25 Dec). */
  const toSunrise = m.current === 0 && !!m.endsAt && m.endsAt < m.nextAt;
  const nextAt = toSunrise && m.endsAt ? m.endsAt : m.nextAt;
  const name = toSunrise ? "Sunrise" : m.names[m.next];
  const arabicName = toSunrise ? "الشروق" : m.arabic ? m.arabic[m.next] : "";
  const glyph = toSunrise ? 0 : m.next;
  const timeOf = clock(nextAt);
  const top = style?.lockTop ?? "hijri";
  const first = top === "none" ? "" : top === "city" ? m.place || m.hijri : top === "both" ? [m.hijri, m.place].filter(Boolean).join(", ") : m.hijri || name;
  const inline = style?.lockInline === "hijri" && m.hijri ? `${m.hijri}, ${name} ${timeOf}` : style?.lockInline === "city" && m.place ? `${m.place}, ${name} ${timeOf}` : `${name} ${timeOf}`;
  const circle = style?.lockCircle ?? "time";
  const d = new Date(now);
  let day = "";
  try {
    day = d.toLocaleDateString([], { weekday: "short", day: "numeric" });
  } catch {
    day = String(d.getDate());
  }
  const soft = withAlpha(ink, 0.92);
  const btn = 50 * u;
  return (
    <View accessible accessibilityLabel={`Lock Screen with Durus widgets. ${name} at ${timeOf}`} style={{ width: w, height: h, borderRadius: tall ? 0 : 22 * (w / 330), overflow: "hidden" }}>
      <Svg style={{ position: "absolute", left: 0, top: 0 }} width={w} height={h}>
        <Defs>
          <LinearGradient id="lockWall" x1="0" y1="0" x2="0.3" y2="1">
            <Stop offset="0" stopColor={wall.top} />
            <Stop offset="1" stopColor={wall.low} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={w} height={h} fill="url(#lockWall)" />
      </Svg>
      <View style={{ alignItems: "center", paddingTop: tall ? h * 0.085 : 14 * u }}>
        {/* The date, and the one line widget beside it (text only, as iOS draws it). */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 * u }}>
          <T style={{ fontSize: 17 * u, fontWeight: "600", color: soft }}>{day}</T>
          <T style={{ fontSize: 17 * u, fontWeight: "600", color: soft }}>{inline}</T>
        </View>
        <T style={{ fontSize: 92 * u, lineHeight: 100 * u, fontWeight: "700", letterSpacing: -2 * u, color: withAlpha(ink, 0.96), fontVariant: ["tabular-nums"] }}>{clock(now).replace(/\s?[AP]M$/i, "")}</T>
        {/* The card and the circle, under the clock, in the Lock Screen's white. */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 * u, marginTop: 4 * u }}>
          <View style={{ width: 158 * u, gap: 1 * u }}>
            {first ? <T style={{ fontSize: 16 * u, fontWeight: "700", color: ink }}>{first}</T> : null}
            {style?.lockArabic && arabicName ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 * u }}>
                <RNText allowFontScaling={false} numberOfLines={1} style={{ fontSize: (top === "none" ? 18 : 15) * u, fontWeight: "600", color: ink, writingDirection: "rtl" }}>
                  {arabicName}
                </RNText>
                <T style={{ fontSize: 14 * u, fontWeight: "600", color: ink }}>{timeOf}</T>
              </View>
            ) : (
              <T style={{ fontSize: (top === "none" ? 16 : 14) * u, fontWeight: top === "none" ? "700" : "600", color: ink }}>{`${name} at ${timeOf}`}</T>
            )}
            {style?.lockNoCount ? null : <T style={{ fontSize: 14 * u, fontWeight: "600", color: soft }}>{relative(nextAt - now)}</T>}
          </View>
          <View style={{ width: 64 * u, height: 64 * u, borderRadius: 32 * u, backgroundColor: withAlpha(ink, 0.18), alignItems: "center", justifyContent: "center" }}>
            {circle === "time" ? null : <HourGlyph i={glyph} color={ink} size={(circle === "symbol" ? 22 : 11) * u} />}
            {circle === "symbol" ? (
              <T style={{ fontSize: 11 * u, fontWeight: "600", color: ink }}>{name}</T>
            ) : circle === "count" ? (
              <>
                <T style={{ fontSize: 11 * u, fontWeight: "700", color: ink }}>{name}</T>
                <T style={{ fontSize: 10 * u, fontWeight: "600", color: ink, fontVariant: ["tabular-nums"] }}>{countdown(nextAt - now)}</T>
              </>
            ) : (
              <>
                <T style={{ fontSize: 11 * u, fontWeight: "700", color: ink }}>{name}</T>
                <T style={{ fontSize: 10 * u, fontWeight: "500", color: ink }}>{timeOf.replace(/\s?[AP]M$/i, "")}</T>
                <T style={{ fontSize: 10 * u, fontWeight: "600", color: ink, fontVariant: ["tabular-nums"] }}>{countdown(nextAt - now)}</T>
              </>
            )}
          </View>
        </View>
      </View>
      {tall ? (
        <>
          {/* The torch and the camera, and the bar to swipe up. */}
          <View style={{ position: "absolute", left: 46 * u, bottom: 40 * u, width: btn, height: btn, borderRadius: btn / 2, backgroundColor: withAlpha(WIDGET_PAINTS.charcoal.top, 0.45), alignItems: "center", justifyContent: "center" }}>
            <Svg width={20 * u} height={20 * u} viewBox="0 0 24 24">
              <Path d="M8 2h8v4l-2 4v11a1 1 0 01-1 1h-2a1 1 0 01-1-1V10L8 6z" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
            </Svg>
          </View>
          <View style={{ position: "absolute", right: 46 * u, bottom: 40 * u, width: btn, height: btn, borderRadius: btn / 2, backgroundColor: withAlpha(WIDGET_PAINTS.charcoal.top, 0.45), alignItems: "center", justifyContent: "center" }}>
            <Svg width={22 * u} height={22 * u} viewBox="0 0 24 24">
              <Path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
              <Circle cx="12" cy="13" r="3.4" stroke={ink} strokeWidth={1.8} fill="none" />
            </Svg>
          </View>
          <View style={{ position: "absolute", bottom: 9 * u, left: (w - 134 * u) / 2, width: 134 * u, height: 5 * u, borderRadius: 3 * u, backgroundColor: withAlpha(ink, 0.9) }} />
        </>
      ) : null}
    </View>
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

/* Today's ayah, sized as the wide widget sizes it (layouts.tsx dailyAyahLayout): an ayah too long to fit whole is named, never cut. */
export function MockAyah({ ayah, sky, w, h, style }: { ayah: AyahWidgetProps; sky: WidgetSky; w: number; h: number; style?: WidgetStyle | null }) {
  const k = w / 330;
  const n = ayah.letters ?? 0;
  const size = n <= 24 ? 25 : n <= 42 ? 20 : n <= 72 ? 17 : n <= 101 ? 14 : 0;
  const room = n <= 24 ? 90 : n <= 42 ? 80 : 0;
  const en = size > 0 && ayah.en && !style?.hideEnglish && ayah.en.length <= room ? ayah.en : "";
  const name = ayah.name ?? "";
  return (
    <Card label={`Ayah of the day widget. ${name}`} w={w} h={h} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={style} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 4 * k, padding: 14 * k }}>
        {size > 0 ? (
          <RNText allowFontScaling={false} style={{ alignSelf: "stretch", fontFamily: FONTS.quran, fontSize: size * k, lineHeight: size * 1.95 * k, color: sky.ink, textAlign: "center", writingDirection: "rtl" }}>
            {ayah.ar}
          </RNText>
        ) : (
          <RNText allowFontScaling={false} style={{ ...letters("serif", "serif"), fontSize: 24 * k, lineHeight: 30 * k, color: sky.ink, textAlign: "center" }}>
            {name}
          </RNText>
        )}
        {en ? (
          <RNText allowFontScaling={false} style={{ fontFamily: FONTS.uiRegular, fontSize: 12.5 * k, lineHeight: 16 * k, color: sky.ink, textAlign: "center" }}>
            {en}
          </RNText>
        ) : null}
        <RNText allowFontScaling={false} numberOfLines={2} style={{ fontFamily: FONTS.uiMedium, fontSize: 11.5 * k, color: size > 0 ? sky.glow : sky.soft, textAlign: "center" }}>
          {size > 0 ? (en && ayah.by ? `${name}, ${ayah.by}` : name) : "Ayah of the day. Tap to read."}
        </RNText>
      </View>
    </Card>
  );
}

/* The learner's own memorization map, as the wide widget lays it out. */
export function MockMap({ map, sky, w, h, style }: { map: MapWidgetProps; sky: WidgetSky; w: number; h: number; style?: WidgetStyle | null }) {
  const k = w / 330;
  const cells = map.cells ?? [];
  const surahs = map.surahs ?? 0;
  const ayahs = map.ayahs ?? 0;
  const line = surahs > 0 ? `${surahs} ${surahs === 1 ? "surah" : "surahs"} by heart` : ayahs > 0 ? `${ayahs} ${ayahs === 1 ? "ayah" : "ayahs"} by heart` : "Recite a surah to light it";
  const cols = 19;
  return (
    <Card label={`Memorization map widget. ${line}`} w={w} h={h} r={22 * k} sky={sky}>
      <SkyFill sky={sky} style={{ blend: style?.blend }} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 * k }}>
        <Svg width={(cols * 15 - 3) * k} height={87 * k} viewBox={`0 0 ${cols * 15 - 3} 87`}>
          {cells.map((v, i) => (
            <Circle key={i} cx={(i % cols) * 15 + 6} cy={Math.floor(i / cols) * 15 + 6} r={6} fill={v > 0 ? sky.glow : sky.ink} opacity={v > 0 ? 0.35 + 0.65 * v : 0.16} />
          ))}
        </Svg>
        <T style={{ ...letters("rounded", "rounded"), fontSize: 11.5 * k, color: sky.ink }}>{line}</T>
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

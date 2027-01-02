/*
  The prayer widgets and the Live Activity, drawn in SwiftUI through
  expo-widgets (owner, 14 Dec: creative, clean prayer time widgets, a Lock
  Screen widget and a Live Activity).

  Each function marked 'widget' is turned into a string at build time
  (babel-preset-expo) and run inside the widget extension's own JavaScript
  context, where VStack, Text, font() and the rest are globals. So these
  functions may use only their props, the environment, those globals, Date
  and Math: nothing else from this file or the app. The `declare const`s
  below exist for type checking only and emit nothing. Colours arrive in the
  props (tokens.ts WIDGET_SKIES), so no colour is written here.

  Three rules learned the hard way (18 Dec):
  - No backslash anywhere in a widget function. The build writes the
    function into a template literal as it stands, so a backslash is lost
    (a regex lost one and matched the wrong thing).
  - No fixedSize() on a Text that shows a date or a timer. Such a Text has
    no size of its own, and on a phone the whole widget drew nothing.
  - Each layout draws its "Open Durus" card when its props are missing (iOS
    asks for a placeholder with none) or when anything in it throws. That
    card's colours are the "@sky...@" marks, filled in by splice.ts.

  The layouts are sent to the extension each time the app starts, so a
  change to them ships in an update, not a build.
*/
import type * as UI from "@expo/ui/swift-ui";
import type * as M from "@expo/ui/swift-ui/modifiers";
import type { WidgetEnvironment } from "expo-widgets";

declare const VStack: typeof UI.VStack;
declare const HStack: typeof UI.HStack;
declare const ZStack: typeof UI.ZStack;
declare const Text: typeof UI.Text;
declare const Image: typeof UI.Image;
declare const Spacer: typeof UI.Spacer;
declare const Rectangle: typeof UI.Rectangle;
declare const Circle: typeof UI.Circle;
declare const ProgressView: typeof UI.ProgressView;
declare const Button: typeof UI.Button;
declare const font: typeof M.font;
declare const foregroundStyle: typeof M.foregroundStyle;
declare const padding: typeof M.padding;
declare const frame: typeof M.frame;
declare const opacity: typeof M.opacity;
declare const monospacedDigit: typeof M.monospacedDigit;
declare const lineLimit: typeof M.lineLimit;
declare const tint: typeof M.tint;
declare const multilineTextAlignment: typeof M.multilineTextAlignment;
declare const buttonStyle: typeof M.buttonStyle;
declare const accessibilityLabel: typeof M.accessibilityLabel;
/* Tapping a widget opens Barakah, where the prayer times are. */
declare const widgetURL: typeof M.widgetURL;

export type Sky = { top: string; low: string; ink: string; soft: string; glow: string };

/* One moment's view of the day, computed in the app (sync.ts) for each timeline entry. */
/* The effects and choices made in the widget studio (src/widgets/style.ts widgetFx). Every part is optional. */
export type Fx = { blend?: string; motif?: string; strong?: boolean; font?: string; big?: boolean; left?: boolean; noDots?: boolean; noPlace?: boolean; noIcon?: boolean; noList?: boolean; noNext?: boolean; noCount?: boolean; hijri?: boolean; noSub?: boolean; noTitle?: boolean; noSource?: boolean; noEn?: boolean; ar?: boolean; lockTop?: string; lockAr?: boolean; lockNoCount?: boolean; lockCircle?: string; lockInline?: string };

export type PrayerProps = {
  place: string;
  /* Fajr, Dhuhr, Asr, Maghrib, Isha. */
  names: string[];
  arabic: string[];
  /* Today's five times, epoch ms. */
  times: number[];
  /* The prayer whose time has begun (-1 before Fajr), the next one, and when. */
  current: number;
  next: number;
  nextAt: number;
  /* When the prayer in focus stops being due: sunrise for Fajr, else the next prayer. */
  endsAt?: number;
  prevAt: number;
  sky: Sky;
  /* The Hijri date of this entry, e.g. "5 Rajab 1448" (lib/time.ts). */
  hijri: string;
  /*
    The colour choices by key (tokens.ts WIDGET_LOOKS), and the one picked in
    Edit Widget, which the widget extension adds to each entry (builds after 15 Dec).
    No pick, or "sky", wears the sky of the hour.
  */
  looks?: Record<string, Sky>;
  look?: string;
  /* The colours chosen in the app (Settings, Prayer times), a key of `looks`. Edit Widget's choice, where a build has it, comes first. */
  pick?: string;
  /* Effects chosen in the app (src/widgets/style.ts widgetFx). */
  fx?: Fx;
  /* A design of its own for a size of this widget, by widgetFamily (style.ts byFamily). No `sky` in it means the sky of the hour. */
  by?: Record<string, { sky?: Sky; fx?: Fx }>;
  /* The prayer dots (marks.ts): the Barakah day, each prayer's mark (0, 0.5 late, 1), and when each was last tapped here. */
  day?: string;
  marks?: number[];
  taps?: number[];
};

/* ---------- Prayer times: home screen and Lock Screen ---------- */

export const prayerTimesLayout = (p: PrayerProps, env: WidgetEnvironment) => {
  "widget";
  const SYMBOLS = ["sunrise.fill", "sun.max.fill", "sun.haze.fill", "sunset.fill", "moon.stars.fill"];
  /* Drawn when there is nothing to show: no props yet, or something below threw. */
  const open = (line: string, url: string) => {
    const f = env ? env.widgetFamily : "";
    if (f === "accessoryInline") return <Text>{line}</Text>;
    if (f === "accessoryCircular" || f === "accessoryRectangular") {
      return (
        <VStack modifiers={[widgetURL(url)]}>
          <Text modifiers={[font({ size: 13, weight: "semibold" }), multilineTextAlignment("center")]}>{line}</Text>
        </VStack>
      );
    }
    const s = (p && p.sky) || { top: "@sky.top@", low: "@sky.low@", ink: "@sky.ink@", soft: "@sky.soft@", glow: "@sky.glow@" };
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <Rectangle modifiers={[foregroundStyle({ type: "linearGradient", colors: [s.top, s.low], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } })]} />
        <VStack spacing={6} modifiers={[padding({ all: 12 })]}>
          <Image systemName="moon.stars.fill" size={18} color={s.glow} />
          <Text modifiers={[font({ size: 13, weight: "semibold" }), foregroundStyle(s.ink), multilineTextAlignment("center")]}>{line}</Text>
        </VStack>
      </ZStack>
    );
  };
  /* iOS asked for a placeholder, or nothing has been stored yet: no props at all. */
  if (!p || !p.sky) return open("Open Durus", "durus://barakah");
  if (!p.nextAt) {
    /* No place yet (sync.ts placeholder). */
    if (env.widgetFamily === "accessoryInline") return open("Open Durus for prayer times", "durus://barakah?setup=prayer");
    return open("Tap to set up prayer times", "durus://barakah?setup=prayer");
  }
  try {
    const fam = env.widgetFamily;
    /*
      The prayer in focus (owner, 15 Dec: at Asr time it showed Maghrib before
      Asr was prayed): the one whose time has begun, until it is marked here
      or the next one begins; then the next. Marking it on the dots moves the
      focus on at once.
    */
    const mk = p.marks ?? [0, 0, 0, 0, 0];
    const due = !!p.day && p.current >= 0 && (mk[p.current] ?? 0) === 0;
    const focus = due ? p.current : p.next;
    const at = new Date(due ? p.times[p.current] : p.nextAt);
    /* Edit Widget's choice first; then this size's own design; then the shared one; then the sky of the hour. */
    const own = p.by && fam ? p.by[fam] : null;
    const sky = (p.look && p.looks && p.looks[p.look]) || (own ? own.sky || p.sky : (p.pick && p.looks && p.looks[p.pick]) || p.sky);

    /* What the Lock Screen widgets show, chosen in the widget studio (shared design only). */
    const lk = p.fx || {};

    /*
      The Lock Screen goes by the clock alone (owner, 25 Dec, from a user):
      the next thing to come and how long until it, sunrise included, whether
      or not the last prayer is marked. Marking stays on the Home Screen.
    */
    const toSunrise = p.current === 0 && !!p.endsAt && p.endsAt < p.nextAt;
    const lockAt = new Date(toSunrise && p.endsAt ? p.endsAt : p.nextAt);
    const lockFrom = new Date(toSunrise ? p.times[0] : p.prevAt);
    const lockName = toSunrise ? "Sunrise" : p.names[p.next];
    const lockArabic = toSunrise ? "الشروق" : p.arabic ? p.arabic[p.next] : "";
    const lockSym = SYMBOLS[toSunrise ? 0 : p.next];
    const lockTime = lockAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

    if (fam === "accessoryInline") {
      /* One line of text only: the time is written out here, in the phone's own format. */
      if (lk.lockInline === "hijri" && p.hijri) return <Text>{`${p.hijri}, ${lockName} ${lockTime}`}</Text>;
      if (lk.lockInline === "city" && p.place) return <Text>{`${p.place}, ${lockName} ${lockTime}`}</Text>;
      return <Text>{`${lockName} ${lockTime}`}</Text>;
    }

    if (fam === "accessoryCircular") {
      /* Small and round: the prayer, its time and how long until it. Or, as chosen, the symbol with the countdown, or the symbol large. */
      const timer = <Text timerInterval={{ lower: lockFrom, upper: lockAt }} countsDown modifiers={[font({ size: 10, weight: "semibold", design: "rounded" }), monospacedDigit(), multilineTextAlignment("center"), frame({ width: 50 }), lineLimit(1)]} />;
      if (lk.lockCircle === "count") {
        return (
          <ZStack modifiers={[widgetURL("durus://barakah")]}>
            <Circle modifiers={[opacity(0.18)]} />
            <VStack spacing={0}>
              <Image systemName={lockSym as never} size={11} />
              <Text modifiers={[font({ size: 11, weight: "bold" }), lineLimit(1)]}>{lockName}</Text>
              {timer}
            </VStack>
          </ZStack>
        );
      }
      if (lk.lockCircle === "symbol") {
        return (
          <ZStack modifiers={[widgetURL("durus://barakah")]}>
            <Circle modifiers={[opacity(0.18)]} />
            <VStack spacing={2}>
              <Image systemName={lockSym as never} size={22} />
              <Text modifiers={[font({ size: 11, weight: "semibold" }), lineLimit(1)]}>{lockName}</Text>
            </VStack>
          </ZStack>
        );
      }
      return (
        <ZStack modifiers={[widgetURL("durus://barakah")]}>
          {/* expo-widgets 55 cannot render AccessoryWidgetBackground (it shows "Unable to get the view"), so a faint circle stands in. */}
          <Circle modifiers={[opacity(0.18)]} />
          <VStack spacing={0}>
            <Text modifiers={[font({ size: 11, weight: "bold" }), lineLimit(1)]}>{lockName}</Text>
            <Text modifiers={[font({ size: 10, weight: "medium" }), lineLimit(1)]}>{lockTime.replace(/[^0-9]?[AP]M$/i, "")}</Text>
            {timer}
          </VStack>
        </ZStack>
      );
    }

    if (fam === "accessoryRectangular") {
      /* Owner's reference (14 Dec): the Hijri date, "Fajr at 06:00", then how long until it. */
      return (
        <VStack modifiers={[widgetURL("durus://barakah")]} alignment="leading" spacing={1}>
          {lk.lockTop === "none" ? null : (
            <Text modifiers={[font({ size: 16, weight: "bold" }), lineLimit(1)]}>
              {(lk.lockTop === "city" && p.place) || (lk.lockTop === "both" && p.place && p.hijri ? `${p.hijri}, ${p.place}` : "") || p.hijri || lockName}
            </Text>
          )}
          {/* The Arabic name stands in a Text of its own, never joined to English. */}
          {lk.lockAr && lockArabic ? (
            <HStack spacing={6}>
              <Text modifiers={[font({ size: lk.lockTop === "none" ? 18 : 15, weight: "semibold" }), lineLimit(1)]}>{lockArabic}</Text>
              <Text modifiers={[font({ size: 14, weight: "semibold" }), lineLimit(1)]}>{lockTime}</Text>
            </HStack>
          ) : (
            <Text modifiers={[font({ size: lk.lockTop === "none" ? 16 : 14, weight: lk.lockTop === "none" ? "bold" : "semibold" }), lineLimit(1)]}>{`${lockName} at ${lockTime}`}</Text>
          )}
          {lk.lockNoCount ? null : <Text date={lockAt} dateStyle="relative" modifiers={[font({ size: 14, weight: "semibold" }), lineLimit(1)]} />}
        </VStack>
      );
    }

    /* The background as designed in the app: a fade down, a slant across, or one flat colour; and a large faint mark behind the text. */
    const fx = (own && own.fx) || p.fx || {};
    const slant = fx.blend === "slant";
    /* Arabic names, on the Home Screen card only: each alone in its own Text. */
    const shown = (i: number) => (fx.ar && p.arabic && p.arabic[i] ? p.arabic[i] : p.names[i]);
    const sky_ = (
      <ZStack>
        <Rectangle
          modifiers={[
            foregroundStyle({
              type: "linearGradient",
              colors: [sky.top, fx.blend === "solid" ? sky.top : sky.low],
              startPoint: { x: slant ? 0 : 0.5, y: 0 },
              endPoint: { x: slant ? 1 : 0.5, y: 1 },
            }),
          ]}
        />
        {fx.motif ? <Image systemName={(fx.motif === "hour" ? SYMBOLS[focus] : fx.motif) as never} size={fam === "systemLarge" ? 170 : 104} color={sky.glow} modifiers={[opacity(fx.strong ? 0.26 : 0.13)]} /> : null}
      </ZStack>
    );
    /* The letters of the name and the countdown: rounded unless another is chosen. */
    const des = fx.font === "serif" ? "serif" : fx.font === "default" ? "default" : "rounded";
    /* With the list of times taken off, the wide widget has room for a larger name. */
    const roomy = !!fx.noList && fam !== "systemSmall";
    const nameSize = fam === "systemSmall" ? 30 : roomy ? (fx.big ? 44 : 38) : fx.big ? 35 : 30;

    /* The five prayers as dots: begun ones full, the next one in the glow colour, the rest faint. */
    const dots = (
      <HStack spacing={6}>
        {p.names.map((n, i) => (
          <Circle
            key={n}
            modifiers={[
              frame({ width: 7, height: 7 }),
              foregroundStyle(i === focus ? sky.glow : sky.ink),
              opacity(i === focus ? 1 : i <= p.current ? 0.9 : 0.28),
            ]}
          />
        ))}
      </HStack>
    );

    /*
      Medium and large: the dots are the day's prayer marks, and tapping one
      marks it, as on Barakah (src/widgets/marks.ts): once late, twice on time,
      three times clear. The tap runs here in the widget; the app reads it back.
    */
    const marks = p.marks ?? [0, 0, 0, 0, 0];
    /*
      Each dot's Button is a whole 28 by 44 cell, side by side with no gaps,
      so a finger near a dot marks it instead of opening the app (owner, 14
      Dec: the 18pt dots were hard to hit). The medium widget has no room for
      a 44 high row, so the row keeps its 24 high place in the layout and the
      cells reach 10 above and below it; the dots stay where they were. The
      large widget has the room, so its row is 44 high.
      The near-clear Rectangle fills the cell so all of it takes the tap.
    */
    const rowHigh = fam === "systemLarge" ? 44 : 24;
    const tapDots = (
      <HStack spacing={0} modifiers={[frame({ height: rowHigh })]}>
        {p.names.map((n, i) => {
          const v = marks[i] ?? 0;
          const done = v >= 1;
          const late = v > 0 && !done;
          return (
            <Button
              key={n}
              target={`prayer_${i}`}
              modifiers={[buttonStyle("plain"), accessibilityLabel(`${n}, ${done ? "on time" : late ? "prayed late" : "not marked"}`)]}
              onPress={
                (() => {
                  /* slice, not spread: spread can compile to a helper the widget runtime lacks. */
                  const nextMarks = (p.marks ?? [0, 0, 0, 0, 0]).slice();
                  const nextTaps = (p.taps ?? [0, 0, 0, 0, 0]).slice();
                  const was = nextMarks[i] ?? 0;
                  nextMarks[i] = was >= 1 ? 0 : was > 0 ? 1 : 0.5;
                  nextTaps[i] = Date.now();
                  return { marks: nextMarks, taps: nextTaps };
                }) as never
              }
            >
              <ZStack modifiers={[frame({ width: 28, height: 44 })]}>
                <Rectangle modifiers={[foregroundStyle(sky.ink), opacity(0.001)]} />
                {/* Late reads as on Barakah: a ring with its lower half filled. On a phone the symbol named for the bottom half drew its dark half on top (owner's screenshot, 19 Dec), so the other one is used. */}
                {late ? (
                  <Image systemName="circle.tophalf.filled" size={17} color={sky.ink} modifiers={[opacity(0.9)]} />
                ) : (
                  <Circle
                    modifiers={[
                      frame({ width: 18, height: 18 }),
                      foregroundStyle(i === focus && !done ? sky.glow : sky.ink),
                      opacity(done ? 0.9 : i === focus ? 0.45 : 0.18),
                    ]}
                  />
                )}
                {done ? <Image systemName="checkmark" size={10} color={sky.top} /> : null}
              </ZStack>
            </Button>
          );
        })}
      </HStack>
    );

    /*
      How wide the countdown is when this entry begins, which is the widest it
      gets: "12:00:00", "1:51:42", "51:42" or "9:59" in 16pt rounded digits.
    */
    const until = due ? new Date(p.endsAt ?? p.nextAt) : at;
    const left = until.getTime() - (env.date ? env.date.getTime() : Date.now());
    const timerWide = left >= 36000000 ? 80 : left >= 3600000 ? 70 : left >= 600000 ? 54 : 44;

    const placeRow = fx.noIcon && fx.noPlace ? null : (
      <HStack spacing={5}>
        {fx.noIcon ? null : <Image systemName={SYMBOLS[focus] as never} size={13} color={sky.glow} />}
        {fx.noPlace ? null : <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle(sky.soft)]}>{(p.place || "").toUpperCase()}</Text>}
      </HStack>
    );
    /* The countdown sits centred under the prayer's name, whatever its length (owner, 15 Dec). */
    const nameBlock = (
        <VStack alignment="center" spacing={2}>
          <Text modifiers={[font({ size: nameSize, weight: "bold", design: des }), foregroundStyle(sky.ink), lineLimit(1)]}>{shown(focus)}</Text>
          {/* Medium and large list the times on the right, so only small repeats it here (owner, 15 Dec). */}
          {fam === "systemSmall" ? <Text date={at} dateStyle="time" modifiers={[font({ size: 13, weight: "medium" }), foregroundStyle(sky.soft)]} /> : null}
          {/*
            "Maghrib in 1:51:42" (owner, 15 Dec). A timer Text takes all the
            width it is offered, so a frame as wide as its digits holds it and
            the line can be centred. Never fixedSize: see the top of this file.
          */}
          {fx.noCount ? null : (
            <HStack spacing={5}>
              <Text modifiers={[font({ size: 16, weight: "semibold" }), foregroundStyle(sky.glow)]}>{due ? "ends in" : "in"}</Text>
              <Text
                timerInterval={{ lower: new Date(p.prevAt), upper: until }}
                countsDown
                modifiers={[font({ size: 16, weight: "bold", design: des }), foregroundStyle(sky.glow), monospacedDigit(), frame({ width: timerWide })]}
              />
            </HStack>
          )}
          {fx.hijri && p.hijri ? <Text modifiers={[font({ size: 11, weight: "medium" }), foregroundStyle(sky.soft), lineLimit(1)]}>{p.hijri}</Text> : null}
        </VStack>
    );
    const nextBlock = (
      <VStack alignment="leading" spacing={2}>
        {placeRow}
        <Spacer />
        {nameBlock}
      </VStack>
    );

    /* The day's five times, the one in focus in the glow colour. */
    const list = (
      <VStack alignment="trailing" spacing={5}>
        {p.names.map((n, i) => (
          <HStack key={n} spacing={10} modifiers={[opacity(i === focus ? 1 : i <= p.current ? 0.55 : 0.85)]}>
            <Text modifiers={[font({ size: 14, weight: i === focus ? "bold" : "regular" }), foregroundStyle(i === focus ? sky.glow : sky.ink)]}>{shown(i)}</Text>
            <Text date={new Date(p.times[i])} dateStyle="time" modifiers={[font({ size: 14, weight: i === focus ? "bold" : "regular" }), foregroundStyle(i === focus ? sky.glow : sky.ink), monospacedDigit()]} />
          </HStack>
        ))}
      </VStack>
    );

    /* Designed without the list of times (owner, 19 Dec): the next prayer alone, centred, larger. */
    if ((fam === "systemMedium" || fam === "systemLarge") && fx.noList) {
      return (
        <ZStack modifiers={[widgetURL("durus://barakah")]}>
          {sky_}
          <VStack alignment="leading" modifiers={[padding({ all: 16 })]}>
            <HStack>
              {placeRow}
              <Spacer />
            </HStack>
            <Spacer />
            <HStack>
              <Spacer />
              <VStack alignment="center" spacing={fam === "systemLarge" ? 12 : 6}>
                {nameBlock}
                {fx.noDots ? null : p.day ? tapDots : dots}
              </VStack>
              <Spacer />
            </HStack>
            {fam === "systemLarge" ? <Spacer /> : null}
          </VStack>
        </ZStack>
      );
    }

    /* Designed without the next prayer: the day's times alone, centred. The dots need the large widget's room. */
    if ((fam === "systemMedium" || fam === "systemLarge") && fx.noNext) {
      return (
        <ZStack modifiers={[widgetURL("durus://barakah")]}>
          {sky_}
          <VStack alignment="leading" modifiers={[padding({ all: 16 })]}>
            <HStack>
              {placeRow}
              <Spacer />
            </HStack>
            <Spacer />
            <HStack>
              <Spacer />
              <VStack alignment="center" spacing={12}>
                {list}
                {fam === "systemLarge" && !fx.noDots ? (p.day ? tapDots : dots) : null}
              </VStack>
              <Spacer />
            </HStack>
            <Spacer />
          </VStack>
        </ZStack>
      );
    }

    if (fam === "systemMedium" || fam === "systemLarge") {
      return (
        <ZStack modifiers={[widgetURL("durus://barakah")]}>
          {sky_}
          <HStack spacing={14} modifiers={[padding({ all: 16 })]}>
            <VStack alignment="leading">
              {placeRow}
              <Spacer />
              {/* The name and countdown sit centred over the row of dots (owner, 19 Dec). */}
              <VStack alignment="center" spacing={fam === "systemLarge" ? 10 : 6}>
                {nameBlock}
                {fx.noDots ? null : p.day ? tapDots : dots}
              </VStack>
            </VStack>
            <Spacer />
            {list}
          </HStack>
        </ZStack>
      );
    }

    /* Centered unless the left edge is chosen (owner, 19 Dec): the place at the top, the prayer in the middle, the dots at the foot. */
    if (!fx.left) {
      return (
        <ZStack modifiers={[widgetURL("durus://barakah")]}>
          {sky_}
          <VStack alignment="center" spacing={6} modifiers={[padding({ all: 15 })]}>
            {placeRow}
            <Spacer />
            {nameBlock}
            <Spacer />
            {fx.noDots ? null : dots}
          </VStack>
        </ZStack>
      );
    }
    return (
      <ZStack modifiers={[widgetURL("durus://barakah")]}>
        {sky_}
        <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 15 })]}>
          <HStack>
            {nextBlock}
            <Spacer />
          </HStack>
          {fx.noDots ? null : dots}
        </VStack>
      </ZStack>
    );
  } catch (e) {
    /* Better the plain card than nothing at all. */
    return open("Open Durus", "durus://barakah");
  }
};

/* ---------- Prayer sky: the next prayer's name in Arabic, large, on the hour's sky ---------- */

export const prayerSkyLayout = (p: PrayerProps, env: WidgetEnvironment) => {
  "widget";
  const SYMBOLS = ["sunrise.fill", "sun.max.fill", "sun.haze.fill", "sunset.fill", "moon.stars.fill"];
  /* Drawn when there is nothing to show: no props yet, or something below threw. */
  const open = (line: string, url: string) => {
    const f = env ? env.widgetFamily : "";
    if (f === "accessoryInline") return <Text>{line}</Text>;
    if (f === "accessoryCircular" || f === "accessoryRectangular") {
      return (
        <VStack modifiers={[widgetURL(url)]}>
          <Text modifiers={[font({ size: 13, weight: "semibold" }), multilineTextAlignment("center")]}>{line}</Text>
        </VStack>
      );
    }
    const s = (p && p.sky) || { top: "@sky.top@", low: "@sky.low@", ink: "@sky.ink@", soft: "@sky.soft@", glow: "@sky.glow@" };
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <Rectangle modifiers={[foregroundStyle({ type: "linearGradient", colors: [s.top, s.low], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } })]} />
        <VStack spacing={6} modifiers={[padding({ all: 12 })]}>
          <Image systemName="moon.stars.fill" size={18} color={s.glow} />
          <Text modifiers={[font({ size: 13, weight: "semibold" }), foregroundStyle(s.ink), multilineTextAlignment("center")]}>{line}</Text>
        </VStack>
      </ZStack>
    );
  };
  /* iOS asked for a placeholder, or nothing has been stored yet: no props at all. */
  if (!p || !p.sky) return open("Open Durus", "durus://barakah");
  if (!p.nextAt) {
    /* No place yet (sync.ts placeholder). */
    if (env.widgetFamily === "accessoryInline") return open("Open Durus for prayer times", "durus://barakah?setup=prayer");
    return open("Tap to set up prayer times", "durus://barakah?setup=prayer");
  }
  try {
    const own = p.by && env.widgetFamily ? p.by[env.widgetFamily] : null;
    const sky = (p.look && p.looks && p.looks[p.look]) || (own ? own.sky || p.sky : (p.pick && p.looks && p.looks[p.pick]) || p.sky);
    const fx = (own && own.fx) || p.fx || {};
    const at = new Date(p.nextAt);
    const wide = env.widgetFamily === "systemMedium";
    return (
      <ZStack modifiers={[widgetURL("durus://barakah")]}>
        <Rectangle
          modifiers={[
            foregroundStyle({
              type: "linearGradient",
              colors: [sky.top, fx.blend === "solid" ? sky.top : sky.low],
              startPoint: { x: fx.blend === "slant" ? 0 : 0.2, y: 0 },
              endPoint: { x: fx.blend === "slant" ? 1 : 0.8, y: 1 },
            }),
          ]}
        />
        {fx.motif ? <Image systemName={(fx.motif === "hour" ? SYMBOLS[p.next] : fx.motif) as never} size={104} color={sky.glow} modifiers={[opacity(fx.strong ? 0.26 : 0.13)]} /> : null}
        <VStack spacing={4} modifiers={[padding({ all: 14 })]}>
          {fx.noIcon ? null : <Image systemName={SYMBOLS[p.next] as never} size={wide ? 22 : 18} color={sky.glow} />}
          <Text modifiers={[font({ size: wide ? 46 : 38, weight: "semibold" }), foregroundStyle(sky.ink), lineLimit(1)]}>{p.arabic[p.next]}</Text>
          {fx.noSub ? null : (
            <HStack spacing={6}>
              <Text modifiers={[font({ size: 13, weight: "medium" }), foregroundStyle(sky.soft)]}>{p.names[p.next]}</Text>
              <Text date={at} dateStyle="time" modifiers={[font({ size: 13, weight: "medium" }), foregroundStyle(sky.soft)]} />
            </HStack>
          )}
          {fx.noCount ? null : <Text timerInterval={{ lower: new Date(p.prevAt), upper: at }} countsDown modifiers={[font({ size: wide ? 22 : 18, weight: "semibold", design: "rounded" }), foregroundStyle(sky.glow), monospacedDigit(), multilineTextAlignment("center")]} />}
        </VStack>
      </ZStack>
    );
  } catch (e) {
    /* Better the plain card than nothing at all. */
    return open("Open Durus", "durus://barakah");
  }
};

/* ---------- Live Activity: the next prayer on the Lock Screen and in the Dynamic Island ---------- */

export const nextPrayerActivity = (p: PrayerProps) => {
  "widget";
  const SYMBOLS = ["sunrise.fill", "sun.max.fill", "sun.haze.fill", "sunset.fill", "moon.stars.fill"];
  const sky = (p.look && p.looks && p.looks[p.look]) || (p.pick && p.looks && p.looks[p.pick]) || p.sky;
  const at = new Date(p.nextAt);
  const range = { lower: new Date(p.prevAt), upper: at };
  const symbol = SYMBOLS[p.next] as never;
  const countdown = (size: number) => (
    <Text timerInterval={range} countsDown modifiers={[font({ size, weight: "semibold", design: "rounded" }), monospacedDigit(), foregroundStyle(sky.glow)]} />
  );
  return {
    banner: (
      <ZStack>
        <Rectangle modifiers={[foregroundStyle({ type: "linearGradient", colors: [sky.top, sky.low], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } })]} />
        <VStack spacing={10} modifiers={[padding({ all: 16 })]}>
          <HStack>
            <VStack alignment="leading" spacing={2}>
              <HStack spacing={6}>
                <Image systemName={symbol} size={15} color={sky.glow} />
                <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(sky.soft)]}>{`NEXT PRAYER, ${p.place.toUpperCase()}`}</Text>
              </HStack>
              <HStack spacing={8}>
                <Text modifiers={[font({ size: 26, weight: "bold", design: "rounded" }), foregroundStyle(sky.ink)]}>{p.names[p.next]}</Text>
                <Text date={at} dateStyle="time" modifiers={[font({ size: 16, weight: "medium" }), foregroundStyle(sky.soft)]} />
              </HStack>
            </VStack>
            <Spacer />
            {countdown(28)}
          </HStack>
          <ProgressView timerInterval={range} countsDown={false} modifiers={[tint(sky.glow)]} />
          <HStack>
            {p.names.map((n, i) => (
              <HStack key={n} spacing={0} modifiers={[frame({ maxWidth: 1000 })]}>
                <Text modifiers={[font({ size: 11, weight: i === p.next ? "bold" : "regular" }), foregroundStyle(i === p.next ? sky.glow : sky.ink), opacity(i <= p.current && i !== p.next ? 0.55 : 1)]}>{n}</Text>
              </HStack>
            ))}
          </HStack>
        </VStack>
      </ZStack>
    ),
    compactLeading: <Image systemName={symbol} color={sky.glow} />,
    compactTrailing: (
      <Text timerInterval={range} countsDown modifiers={[font({ size: 14, weight: "semibold", design: "rounded" }), monospacedDigit(), frame({ maxWidth: 56 })]} />
    ),
    minimal: <Image systemName={symbol} color={sky.glow} />,
    expandedLeading: (
      <VStack alignment="leading" spacing={2} modifiers={[padding({ leading: 6 })]}>
        <Text modifiers={[font({ size: 12 }), foregroundStyle({ type: "hierarchical", style: "secondary" })]}>Next prayer</Text>
        <Text modifiers={[font({ size: 22, weight: "bold", design: "rounded" })]}>{p.names[p.next]}</Text>
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={2} modifiers={[padding({ trailing: 6 })]}>
        <Text date={at} dateStyle="time" modifiers={[font({ size: 12 }), foregroundStyle({ type: "hierarchical", style: "secondary" })]} />
        {countdown(22)}
      </VStack>
    ),
    expandedBottom: <ProgressView timerInterval={range} countsDown={false} modifiers={[tint(sky.glow), padding({ horizontal: 6 })]} />,
  };
};

/* ---------- Daily hadith: one short saying a day, on the Lock Screen (owner, 18 Dec) ---------- */

/*
  In the Lock Screen prayer widget's style: plain text lines, leading, in
  the Lock Screen's own colour. The saying, then its source, small. The text
  and source come from hadith.ts; the shorter the saying, the larger it is
  set, and the longest (about 95 letters) still fits four lines.
*/
export type HadithWidgetProps = {
  text?: string;
  source?: string;
  /* The Home Screen card's colours: its own, the looks by key, Edit Widget's choice and the app's (as on the prayer widgets). */
  sky?: Sky;
  looks?: Record<string, Sky>;
  look?: string;
  pick?: string;
  fx?: Fx;
};

export const dailyHadithLayout = (p: HadithWidgetProps, env: WidgetEnvironment) => {
  "widget";
  try {
    const has = !!(p && p.text);
    const text = has ? String(p.text) : "Open Durus for today's hadith";
    const fam = env ? env.widgetFamily : "";
    if (fam === "accessoryInline") return <Text>{text}</Text>;
    if (fam === "systemSmall" || fam === "systemMedium" || fam === "systemLarge") {
      /* The Home Screen card (owner, 19 Dec): the saying centred on the chosen colours, its source under it. */
      const sky = (p && p.look && p.looks && p.looks[p.look]) || (p && p.pick && p.looks && p.looks[p.pick]) || (p && p.sky) || { top: "@sky.top@", low: "@sky.low@", ink: "@sky.ink@", soft: "@sky.soft@", glow: "@sky.glow@" };
      const fx = (p && p.fx) || {};
      const small = fam === "systemSmall";
      const len = text.length;
      const big = small ? (len <= 40 ? 16 : len <= 70 ? 14 : 12.5) : fam === "systemLarge" ? (len <= 60 ? 26 : 22) : len <= 40 ? 21 : len <= 70 ? 18 : 16;
      return (
        <ZStack modifiers={[widgetURL("durus://")]}>
          <Rectangle
            modifiers={[
              foregroundStyle({
                type: "linearGradient",
                colors: [sky.top, fx.blend === "solid" ? sky.top : sky.low],
                startPoint: { x: fx.blend === "slant" ? 0 : 0.5, y: 0 },
                endPoint: { x: fx.blend === "slant" ? 1 : 0.5, y: 1 },
              }),
            ]}
          />
          {fx.motif && fx.motif !== "hour" ? <Image systemName={fx.motif as never} size={fam === "systemLarge" ? 170 : 104} color={sky.glow} modifiers={[opacity(fx.strong ? 0.26 : 0.13)]} /> : null}
          <VStack spacing={small ? 5 : 7} modifiers={[padding({ all: small ? 12 : 16 })]}>
            {small || fx.noTitle ? null : <Text modifiers={[font({ size: 10, weight: "semibold" }), foregroundStyle(sky.glow), lineLimit(1)]}>HADITH OF THE DAY</Text>}
            <Text modifiers={[font({ size: big, weight: "semibold", design: fx.font === "rounded" ? "rounded" : fx.font === "default" ? "default" : "serif" }), foregroundStyle(sky.ink), multilineTextAlignment("center"), lineLimit(small ? 7 : 5)]}>{text}</Text>
            {has && p.source && !fx.noSource ? <Text modifiers={[font({ size: 10, weight: "medium" }), foregroundStyle(sky.soft), lineLimit(1)]}>{String(p.source)}</Text> : null}
          </VStack>
        </ZStack>
      );
    }
    const n = text.length;
    const size = n <= 36 ? 15 : n <= 60 ? 13 : n <= 72 ? 12 : 11;
    return (
      <VStack modifiers={[widgetURL("durus://")]} alignment="leading" spacing={1}>
        <Text modifiers={[font({ size: size, weight: "semibold" }), lineLimit(4)]}>{text}</Text>
        {has && p.source ? (
          <Text modifiers={[font({ size: 10, weight: "medium" }), foregroundStyle({ type: "hierarchical", style: "secondary" }), lineLimit(1)]}>{String(p.source)}</Text>
        ) : null}
      </VStack>
    );
  } catch (e) {
    return <Text>Open Durus</Text>;
  }
};

/* ---------- Ayah of the day (January build) ---------- */

/*
  The same well loved ayah Search shows that day. Quran text is never cut
  short: where the ayah does not fit the widget, the widget names it and a tap
  opens it. The translation is there only when it fits whole too. `letters`
  counts the Arabic without its marks, which take no width.
*/
export type AyahWidgetProps = HadithWidgetProps & { ar?: string; letters?: number; en?: string; by?: string; name?: string; link?: string };

export const dailyAyahLayout = (p: AyahWidgetProps, env: WidgetEnvironment) => {
  "widget";
  try {
    const has = !!(p && p.ar && p.name);
    const fam = env ? env.widgetFamily : "";
    const name = has ? String(p.name) : "Open Durus for today's ayah";
    const link = (p && p.link) || "durus://";
    const en = has && p.en ? String(p.en) : "";
    if (fam === "accessoryInline") return <Text>{name}</Text>;
    if (fam !== "systemSmall" && fam !== "systemMedium" && fam !== "systemLarge") {
      if (fam === "accessoryCircular") return <Text modifiers={[font({ size: 11, weight: "semibold" }), multilineTextAlignment("center")]}>{name}</Text>;
      return (
        <VStack modifiers={[widgetURL(link)]} alignment="leading" spacing={1}>
          <Text modifiers={[font({ size: 14, weight: "semibold" }), lineLimit(1)]}>{name}</Text>
          {has ? <Text modifiers={[font({ size: 12 }), lineLimit(3)]}>{en && en.length <= 72 ? en : "Ayah of the day. Tap to read."}</Text> : null}
        </VStack>
      );
    }
    const sky = (p && p.look && p.looks && p.looks[p.look]) || (p && p.pick && p.looks && p.looks[p.pick]) || (p && p.sky) || { top: "@sky.top@", low: "@sky.low@", ink: "@sky.ink@", soft: "@sky.soft@", glow: "@sky.glow@" };
    const fx = (p && p.fx) || {};
    const small = fam === "systemSmall";
    const large = fam === "systemLarge";
    const n = (p && p.letters) || 0;
    const size = !has ? 0 : small ? (n <= 24 ? 19 : n <= 40 ? 15 : 0) : large ? (n <= 40 ? 30 : n <= 75 ? 25 : n <= 110 ? 21 : n <= 170 ? 18 : 0) : n <= 24 ? 25 : n <= 42 ? 20 : n <= 72 ? 17 : n <= 101 ? 14 : 0;
    const room = large ? (n <= 75 ? 160 : n <= 110 ? 150 : 0) : small ? 0 : n <= 24 ? 90 : n <= 42 ? 80 : 0;
    const shown = size > 0 && en && !fx.noEn && en.length <= room;
    return (
      <ZStack modifiers={[widgetURL(link)]}>
        <Rectangle
          modifiers={[
            foregroundStyle({
              type: "linearGradient",
              colors: [sky.top, fx.blend === "solid" ? sky.top : sky.low],
              startPoint: { x: fx.blend === "slant" ? 0 : 0.5, y: 0 },
              endPoint: { x: fx.blend === "slant" ? 1 : 0.5, y: 1 },
            }),
          ]}
        />
        {fx.motif && fx.motif !== "hour" ? <Image systemName={fx.motif as never} size={large ? 170 : 104} color={sky.glow} modifiers={[opacity(fx.strong ? 0.26 : 0.13)]} /> : null}
        <VStack spacing={large ? 10 : 4} modifiers={[padding({ all: small ? 10 : 14 })]}>
          {size > 0 ? <Text modifiers={[font({ family: "AmiriQuran-Regular", size: size }), foregroundStyle(sky.ink), multilineTextAlignment("center")]}>{String(p.ar)}</Text> : null}
          {shown ? <Text modifiers={[font({ size: large ? 15 : 12.5 }), foregroundStyle(sky.ink), multilineTextAlignment("center")]}>{en}</Text> : null}
          {size > 0 ? null : <Text modifiers={[font({ size: small ? 17 : 24, weight: "semibold", design: "serif" }), foregroundStyle(sky.ink), multilineTextAlignment("center")]}>{name}</Text>}
          <Text modifiers={[font({ size: small ? 10.5 : 11.5, weight: "medium" }), foregroundStyle(size > 0 ? sky.glow : sky.soft), multilineTextAlignment("center"), lineLimit(2)]}>
            {size > 0 ? (shown && p.by ? name + ", " + String(p.by) : name) : has ? "Ayah of the day. Tap to read." : "Durus"}
          </Text>
        </VStack>
      </ZStack>
    );
  } catch (e) {
    return <Text>Open Durus</Text>;
  }
};

/* ---------- Memorization map (January build): a light for each surah, as bright as what is known of it ---------- */

/* `cells`: how much of each of the 114 surahs is known by heart, 0 to 1. */
export type MapWidgetProps = HadithWidgetProps & { cells?: number[]; surahs?: number; ayahs?: number };

export const memorizationMapLayout = (p: MapWidgetProps, env: WidgetEnvironment) => {
  "widget";
  try {
    const cells = (p && p.cells) || [];
    const has = cells.length === 114;
    const surahs = (p && p.surahs) || 0;
    const ayahs = (p && p.ayahs) || 0;
    const fam = env ? env.widgetFamily : "";
    const line = !has ? "Open Durus" : surahs > 0 ? surahs + (surahs === 1 ? " surah" : " surahs") + " by heart" : ayahs > 0 ? ayahs + (ayahs === 1 ? " ayah" : " ayahs") + " by heart" : "Recite a surah to light it";
    if (fam === "accessoryInline") return <Text>{line}</Text>;
    if (fam !== "systemSmall" && fam !== "systemMedium" && fam !== "systemLarge") {
      const count = surahs > 0 ? surahs : ayahs;
      if (fam === "accessoryCircular" && has && count > 0) {
        return (
          <VStack modifiers={[widgetURL("durus://map")]} spacing={0}>
            <Text modifiers={[font({ size: 22, weight: "bold", design: "rounded" }), lineLimit(1)]}>{String(count)}</Text>
            <Text modifiers={[font({ size: 9, weight: "medium" }), lineLimit(1)]}>{surahs > 0 ? (surahs === 1 ? "surah" : "surahs") : ayahs === 1 ? "ayah" : "ayahs"}</Text>
          </VStack>
        );
      }
      return <Text modifiers={[font({ size: 11, weight: "semibold" }), multilineTextAlignment("center"), widgetURL("durus://map")]}>{fam === "accessoryCircular" && has ? "Durus" : line}</Text>;
    }
    const sky = (p && p.look && p.looks && p.looks[p.look]) || (p && p.pick && p.looks && p.looks[p.pick]) || (p && p.sky) || { top: "@sky.top@", low: "@sky.low@", ink: "@sky.ink@", soft: "@sky.soft@", glow: "@sky.glow@" };
    const fx = (p && p.fx) || {};
    const large = fam === "systemLarge";
    const cols = fam === "systemMedium" ? 19 : 12;
    const dot = large ? 20 : fam === "systemMedium" ? 12 : 8.5;
    const gap = large ? 4 : fam === "systemMedium" ? 3 : 2;
    const rows: number[][] = [];
    if (has) for (let i = 0; i < 114; i += cols) rows.push(cells.slice(i, i + cols));
    return (
      <ZStack modifiers={[widgetURL("durus://map")]}>
        <Rectangle
          modifiers={[
            foregroundStyle({
              type: "linearGradient",
              colors: [sky.top, fx.blend === "solid" ? sky.top : sky.low],
              startPoint: { x: fx.blend === "slant" ? 0 : 0.5, y: 0 },
              endPoint: { x: fx.blend === "slant" ? 1 : 0.5, y: 1 },
            }),
          ]}
        />
        <VStack spacing={large ? 14 : 6}>
          {has ? (
            <VStack spacing={gap}>
              {rows.map((row, r) => (
                <HStack key={"r" + r} spacing={gap}>
                  {row.map((v, c) => (
                    <Circle key={"c" + c} modifiers={[foregroundStyle(v > 0 ? sky.glow : sky.ink), opacity(v > 0 ? 0.35 + 0.65 * v : 0.16), frame({ width: dot, height: dot })]} />
                  ))}
                </HStack>
              ))}
            </VStack>
          ) : null}
          <Text modifiers={[font({ size: large ? 17 : 11.5, weight: "semibold", design: "rounded" }), foregroundStyle(sky.ink), lineLimit(1)]}>{line}</Text>
        </VStack>
      </ZStack>
    );
  } catch (e) {
    return <Text>Open Durus</Text>;
  }
};

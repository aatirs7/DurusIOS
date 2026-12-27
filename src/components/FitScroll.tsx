import { useState, type ReactNode, type Ref } from "react";
import { ScrollView, type StyleProp, type ViewStyle } from "react-native";

/*
  A page made to sit still on one screen that must never lose its foot on a
  shorter phone, or with larger text (a friend's iPhone 15, 18 Dec: Barakah's
  tiles were squeezed and their second line cut off).

  It is still while what it holds fits, exactly as a plain view would be, and
  it scrolls only once the content, measured, is taller than its window. Give
  the content `flexGrow: 1` or a `minHeight` to keep it centred or spread out.
*/

/* True once the content is taller than its window by more than a rounding point. */
export function needsScroll(view: number, content: number): boolean {
  return view > 0 && content > view + 1;
}

export function FitScroll({
  style,
  contentContainerStyle,
  children,
  ref,
  testID,
}: {
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  ref?: Ref<ScrollView>;
  testID?: string;
}) {
  const [fit, setFit] = useState({ view: 0, content: 0 });
  const scrolls = needsScroll(fit.view, fit.content);
  return (
    <ScrollView
      ref={ref}
      testID={testID}
      style={style}
      contentContainerStyle={contentContainerStyle}
      showsVerticalScrollIndicator={false}
      onLayout={(e) => {
        const view = e.nativeEvent.layout.height;
        setFit((f) => (Math.abs(f.view - view) < 1 ? f : { ...f, view }));
      }}
      onContentSizeChange={(_w, content) => setFit((f) => (Math.abs(f.content - content) < 1 ? f : { ...f, content }))}
      scrollEnabled={scrolls}
      bounces={false}
      alwaysBounceVertical={false}
      overScrollMode="never"
    >
      {children}
    </ScrollView>
  );
}

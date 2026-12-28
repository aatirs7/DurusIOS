import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { BackHandler } from "react-native";

/*
  Android's back button and back gesture, for the screen this sits in.

  Rendered on Android only (the caller checks Platform.OS), so iOS never
  mounts it. `onBack` returns true when it has dealt with the press, false to
  let the system do what it would have done (pop the screen, or leave the app
  from the first one). Only listens while its screen is the one in front.
*/
export function HardwareBack({ onBack }: { onBack: () => boolean }) {
  const latest = useRef(onBack);
  latest.current = onBack;
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => latest.current());
      return () => sub.remove();
    }, []),
  );
  return null;
}

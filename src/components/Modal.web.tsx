import { useEffect, useRef } from "react";
import { Modal as RNModal, View, useWindowDimensions, type ModalProps } from "react-native";

import { useAlerts } from "@/lib/alert.web";
import { useTheme } from "@/theme/useTheme";
import { COLUMN, WIDE, pageColumnLeft } from "@/theme/web";

/*
  Web only: React Native's Modal, with two things the browser needs.

  Its contents keep to the page column on a wide window (src/theme/web.ts),
  so a tip card or a sheet written for a phone does not stretch across a
  desktop. A see-through modal (a scrim and a card) is padded in from the
  sides rather than narrowed: its scrim fills the box absolutely, so it still
  dims the whole window while the card keeps to the column. A full-screen
  sheet sits in the column over the page behind it, dimmed.

  Escape closes the top modal, as a swipe down or the back gesture does on
  the phone. An alert above it takes Escape first (AlertHost.web.tsx).
*/
const open: number[] = [];
let nextId = 0;

function useEscape(visible: boolean | undefined, onRequestClose: ModalProps["onRequestClose"]) {
  const close = useRef(onRequestClose);
  close.current = onRequestClose;
  useEffect(() => {
    if (visible === false) return;
    const id = nextId++;
    open.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (open[open.length - 1] !== id || useAlerts.getState().queue.length > 0) return;
      e.preventDefault();
      close.current?.({} as never);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      open.splice(open.indexOf(id), 1);
    };
  }, [visible]);
}

export function Modal({ children, transparent, ...rest }: ModalProps) {
  const { width } = useWindowDimensions();
  const theme = useTheme();
  useEscape(rest.visible, rest.onRequestClose);
  if (width < WIDE) {
    return (
      <RNModal transparent={transparent} {...rest}>
        {children}
      </RNModal>
    );
  }
  /* Over the page column: beside the sidebar on a tab, centred elsewhere. */
  const left = pageColumnLeft(width);
  if (transparent) {
    return (
      <RNModal transparent {...rest}>
        <View style={{ flex: 1, paddingLeft: left, paddingRight: Math.max(0, width - left - COLUMN) }}>{children}</View>
      </RNModal>
    );
  }
  return (
    <RNModal transparent {...rest}>
      <View style={{ flex: 1, paddingLeft: left, backgroundColor: theme.dark ? "rgba(8,10,16,0.55)" : "rgba(20,30,60,0.28)" }}>
        <View style={{ flex: 1, width: "100%", maxWidth: COLUMN, backgroundColor: theme.colors.paper }}>{children}</View>
      </View>
    </RNModal>
  );
}

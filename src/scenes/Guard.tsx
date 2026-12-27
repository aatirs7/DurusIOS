import { Component, type ReactNode } from "react";
import { Text, View } from "react-native";

import { noteError } from "@/lib/problemLog";

/*
  A private look's art must never take the app down. If a piece of it throws
  while drawing, that piece is left out (the sky and the tiles stay) and what
  went wrong is written small at the top of the screen and into the problem
  log, so it can be fixed. Only an account with private looks can ever see
  this.
*/
export class Guard extends Component<{ what: string; color: string; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };

  static getDerivedStateFromError(e: unknown) {
    const err = e as { message?: string; stack?: string };
    return { error: `${err?.message ?? String(e)}\n${(err?.stack ?? "").split("\n").slice(0, 6).join("\n")}` };
  }

  componentDidCatch(e: unknown) {
    try {
      noteError(e, `scene ${this.props.what}`);
    } catch {
      /* The log is a courtesy. */
    }
  }

  componentDidUpdate(prev: { what: string }) {
    if (prev.what !== this.props.what && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View pointerEvents="none" style={{ position: "absolute", top: 100, left: 12, right: 12 }}>
        <Text selectable style={{ fontSize: 9, lineHeight: 12, color: this.props.color }}>{`${this.props.what}: ${this.state.error}`}</Text>
      </View>
    );
  }
}

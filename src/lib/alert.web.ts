import type { AlertButton, AlertOptions } from "react-native";
import { create } from "zustand";

/*
  Web only: the system alert, drawn by AlertHost.web.tsx. Alerts queue, so
  one opened from another's button (Delete account asks twice) shows after
  the first has closed.
*/
export type QueuedAlert = {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
  cancelable: boolean;
};

export const useAlerts = create<{ queue: QueuedAlert[] }>(() => ({ queue: [] }));

let nextId = 1;

export function showAlert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions): void {
  const list = buttons && buttons.length > 0 ? buttons : [{ text: "OK" }];
  useAlerts.setState((s) => ({
    queue: [...s.queue, { id: nextId++, title, message, buttons: list, cancelable: options?.cancelable !== false }],
  }));
}

/* Closes the alert, then runs the button: a new alert from onPress queues behind nothing. */
export function answerAlert(id: number, button: AlertButton | null): void {
  useAlerts.setState((s) => ({ queue: s.queue.filter((a) => a.id !== id) }));
  button?.onPress?.();
}

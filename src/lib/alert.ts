import { Alert, type AlertButton, type AlertOptions } from "react-native";

/*
  Every alert in the app goes through here. On the phone it is the system
  alert; react-native-web's Alert does nothing, so the web build
  (alert.web.ts) draws its own, through AlertHost.
*/
export function showAlert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions): void {
  Alert.alert(title, message, buttons, options);
}

// eslint-disable-next-line no-restricted-imports
import { Switch as Native, type SwitchProps } from "react-native";

/*
  The phone's own switch, in the middle of its row. On an iPhone React Native
  pins a switch to the top of whatever holds it (alignSelf "flex-start" inside
  its Switch), so a row that centers its items did not center this one and
  every switch sat high (a user, 28 Dec). Use this one everywhere.
*/
export function Switch({ style, ...rest }: SwitchProps) {
  return <Native {...rest} style={[{ alignSelf: "center" }, style]} />;
}

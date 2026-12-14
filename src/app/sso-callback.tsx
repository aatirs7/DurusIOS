import { Redirect } from "expo-router";

/*
  The web build's return from Google or Apple (sso-callback.web.tsx). The
  phone signs in inside a browser sheet and never comes here; a stray link
  goes to the start.
*/
export default function SsoCallback() {
  return <Redirect href="/" />;
}

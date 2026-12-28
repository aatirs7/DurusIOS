import { Redirect } from "expo-router";

/* A link to a page that is gone (an old Settings page, a mistyped address) opens Search, not the router's own error page. */
export default function NotFound() {
  return <Redirect href="/home" />;
}

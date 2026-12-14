import { useWindowDimensions } from "react-native";

/*
  The width a page is drawn in. On the phone, the window; the web build
  (pageWidth.web.ts) keeps to the centred column on a wide window.
*/
export function usePageWidth(): number {
  return useWindowDimensions().width;
}

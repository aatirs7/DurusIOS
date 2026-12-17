import AsyncStorage from "@react-native-async-storage/async-storage";

import { usePrefs } from "./prefs";

/* The reciter chosen for one surah is the reciter, until another is chosen (owner, 17 Dec): also after the app is closed and opened. */
const settle = () => new Promise((r) => setTimeout(r, 20));
it("keeps the chosen reciter when the app starts again", async () => {
  await usePrefs.persist.rehydrate();
  usePrefs.getState().setReciter(174);
  await settle();
  expect(JSON.parse((await AsyncStorage.getItem("durus:prefs"))!).state.reciterId).toBe(174);
  /* A new start: every value is the default until the saved ones are read. */
  const saved = (await AsyncStorage.getItem("durus:prefs"))!;
  usePrefs.setState({ reciterId: 7 });
  await settle();
  await AsyncStorage.setItem("durus:prefs", saved);
  await usePrefs.persist.rehydrate();
  expect(usePrefs.getState().reciterId).toBe(174);
  /* And an app saved before translations came first, which is changed as it opens, keeps it too. */
  await AsyncStorage.setItem("durus:prefs", JSON.stringify({ state: { reciterId: 159 }, version: 1 }));
  await usePrefs.persist.rehydrate();
  expect(usePrefs.getState().reciterId).toBe(159);
});

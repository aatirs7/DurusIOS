import { Directory, type File } from "expo-file-system";
import { Alert } from "react-native";

/*
  Android only: a file from the cache, saved where the reader chooses.

  iOS hands a file to the share sheet by its url. Android's share sheet (as
  React Native reaches it) carries text only, and sending a file needs a
  native module the app does not have. So on Android the system's own folder
  picker opens and a copy is written there, which needs nothing new and no
  storage permission. Callers check Platform.OS; iOS never calls this.
*/
export async function saveCopy(file: File, mime: string): Promise<boolean> {
  try {
    const dir = await Directory.pickDirectoryAsync();
    const out = dir.createFile(file.name, mime);
    out.write(await file.bytes());
    Alert.alert("Saved", file.name);
    return true;
  } catch {
    /* Backing out of the picker lands here too, and needs no words. */
    return false;
  }
}

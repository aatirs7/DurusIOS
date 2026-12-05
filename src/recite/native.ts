import { requireOptionalNativeModule } from "expo";
import { NativeModules, TurboModuleRegistry } from "react-native";

/*
  What this phone's build can do. The recitation engine (Tilawa on ONNX
  Runtime, fed by react-native-audio-api's recorder) and voice search
  (expo-speech-recognition) arrived in the December 2026 native build. Older
  builds take the same over-the-air updates, so every caller asks here first
  and the modules are only ever required lazily, after the answer is yes.
*/

let recite: boolean | null = null;
let speak: boolean | null = null;

/* ONNX Runtime and a microphone stream: Recite features. */
export function canRecite(): boolean {
  if (recite !== null) return recite;
  try {
    recite = NativeModules.Onnxruntime != null && TurboModuleRegistry.get("AudioAPIModule") != null;
  } catch {
    recite = false;
  }
  return recite;
}

/* Apple's speech recognition: voice search. */
export function canSpeak(): boolean {
  if (speak !== null) return speak;
  try {
    speak = requireOptionalNativeModule("ExpoSpeechRecognition") != null;
  } catch {
    speak = false;
  }
  return speak;
}

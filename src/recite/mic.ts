/*
  The microphone as a stream of samples, for the recitation engine. Only
  called once canRecite() is true (src/recite/native.ts), so the native module
  is always there when this file requires it.

  Nothing is recorded to a file and nothing leaves the phone: each buffer is
  handed to the engine and dropped.
*/

import { setMicOpen } from "@/lib/wordAudio";

type AudioApi = typeof import("react-native-audio-api");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const api = (): AudioApi => require("react-native-audio-api") as AudioApi;

export type MicPermission = "granted" | "denied" | "undetermined";

export async function micPermission(ask: boolean): Promise<MicPermission> {
  const { AudioManager } = api();
  const s = ask ? await AudioManager.requestRecordingPermissions() : await AudioManager.checkRecordingPermissions();
  return s === "Granted" ? "granted" : s === "Denied" ? "denied" : "undetermined";
}

export type Mic = { stop(): Promise<void> };

/*
  Open the microphone. `onSamples` gets mono float PCM at whatever rate the
  hardware gives (the engine resamples), about ten times a second, and
  `onLevel` a rough loudness from 0 to 1 for a meter.
*/
export async function openMic(onSamples: (samples: Float32Array, sampleRate: number) => void, onLevel?: (level: number) => void): Promise<Mic> {
  const { AudioManager, AudioRecorder } = api();
  /* Any recitation playing stops, and none starts, while the microphone is open (src/lib/wordAudio.ts). */
  setMicOpen(true);
  /* Whatever fails on the way, the microphone is let go and playback allowed again. */
  const fail = async (e: unknown): Promise<never> => {
    await AudioManager.setAudioSessionActivity(false).catch(() => undefined);
    setMicOpen(false);
    throw e;
  };
  let recorder: InstanceType<AudioApi["AudioRecorder"]>;
  try {
    AudioManager.setSystemOptions({ ios: { category: "playAndRecord", mode: "measurement", options: ["defaultToSpeaker", "allowBluetoothHFP"] } });
    await AudioManager.setAudioSessionActivity(true);
    recorder = new AudioRecorder();
  } catch (e) {
    return fail(e);
  }
  recorder.onAudioReady({ sampleRate: 16000, bufferLength: 1600, channelCount: 1 }, (e) => {
    /* The buffer is reused by the native side: copy before handing it on. */
    const samples = e.buffer.getChannelData(0).slice(0, e.numFrames);
    onSamples(samples, e.buffer.sampleRate);
    if (onLevel) {
      let sum = 0;
      for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
      onLevel(Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 6));
    }
  });
  const started = await recorder.start().catch((e: unknown) => ({ status: "error" as const, message: e instanceof Error ? e.message : undefined }));
  if (started.status === "error") {
    recorder.clearOnAudioReady();
    return fail(new Error(started.message ?? "The microphone did not start."));
  }
  return {
    async stop() {
      recorder.clearOnAudioReady();
      await recorder.stop().catch(() => undefined);
      await AudioManager.setAudioSessionActivity(false).catch(() => undefined);
      setMicOpen(false);
    },
  };
}

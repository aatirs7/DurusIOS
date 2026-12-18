/*
  The microphone as a stream of samples, for the recitation engine. Only
  called once canRecite() is true (src/recite/native.ts), so the native module
  is always there when this file requires it.

  Nothing is recorded to a file and nothing leaves the phone: each buffer is
  handed to the engine and dropped.
*/

import { setMicOpen } from "@/lib/wordAudio";

import { within } from "./watchdog";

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

/* What the phone does to the microphone while it is open: a call or Siri taking it, the audio route changing (car Bluetooth), the recorder failing. */
export type MicEvent = { kind: "interruption"; type: string } | { kind: "route"; reason: string } | { kind: "error"; message: string };

/* How long to wait for the recorder and the audio session to let go before going on without them. */
const LET_GO_MS = 3000;

/*
  Open the microphone. `onSamples` gets mono float PCM at whatever rate the
  hardware gives (the engine resamples), about ten times a second, and
  `onLevel` a rough loudness from 0 to 1 for a meter.
*/
export async function openMic(onSamples: (samples: Float32Array, sampleRate: number) => void, onLevel?: (level: number) => void, onMicEvent?: (e: MicEvent) => void): Promise<Mic> {
  const { AudioManager, AudioRecorder } = api();
  /* Any recitation playing stops, and none starts, while the microphone is open (src/lib/wordAudio.ts). */
  setMicOpen(true);
  /* Whatever fails on the way, the microphone is let go and playback allowed again. */
  const fail = async (e: unknown): Promise<never> => {
    unwatch();
    await within(AudioManager.setAudioSessionActivity(false), LET_GO_MS);
    setMicOpen(false);
    throw e;
  };
  /* Told about interruptions and route changes while open. An older build without these only loses the telling. */
  const subs: { remove(): void }[] = [];
  const unwatch = () => {
    for (const x of subs.splice(0)) {
      try {
        x.remove();
      } catch {
        /* Already gone. */
      }
    }
    try {
      AudioManager.observeAudioInterruptions(false);
    } catch {
      /* Not in this build. */
    }
  };
  if (onMicEvent) {
    try {
      AudioManager.observeAudioInterruptions(true);
      subs.push(AudioManager.addSystemEventListener("interruption", (e) => onMicEvent({ kind: "interruption", type: String(e?.type ?? "") })));
      subs.push(AudioManager.addSystemEventListener("routeChange", (e) => onMicEvent({ kind: "route", reason: String(e?.reason ?? "") })));
    } catch {
      /* Not in this build. */
    }
  }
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
  if (onMicEvent) {
    try {
      recorder.onError((e) => onMicEvent({ kind: "error", message: String(e?.message ?? "") }));
    } catch {
      /* Not in this build. */
    }
  }
  const started = await recorder.start().catch((e: unknown) => ({ status: "error" as const, message: e instanceof Error ? e.message : undefined }));
  if (started.status === "error") {
    recorder.clearOnAudioReady();
    return fail(new Error(started.message ?? "The microphone did not start."));
  }
  return {
    /* Each wait gives up after a moment: the microphone is always let go, and playback always allowed again. */
    async stop() {
      try {
        recorder.clearOnAudioReady();
        if (onMicEvent) recorder.clearOnError();
      } catch {
        /* Nothing to clear. */
      }
      unwatch();
      await within(Promise.resolve().then(() => recorder.stop()), LET_GO_MS);
      await within(Promise.resolve().then(() => AudioManager.setAudioSessionActivity(false)), LET_GO_MS);
      setMicOpen(false);
    },
  };
}

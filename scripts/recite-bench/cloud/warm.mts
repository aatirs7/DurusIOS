/* Puts the listener and the word checker in the cache once, before four copies start. */
const { createTilawa }: any = await import("@tilawa/core/node"); await createTilawa({ tier: "lite", telemetry: false, threads: 1 }); process.exit(0);

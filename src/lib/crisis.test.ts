import { soundsLikeCrisis } from "./crisis";

describe("soundsLikeCrisis", () => {
  it("catches searches that may come from someone at risk", () => {
    for (const q of ["i want to die", "I wanna die", "suicide", "im suicidal", "kill myself", "thinking of killing myself", "i want to end my life", "end it all", "i dont want to live anymore", "I don't want to be alive", "no reason to live", "hurting myself", "self harm", "self-harm", "wish i was dead", "better off dead", "take my own life"]) {
      expect([q, soundsLikeCrisis(q)]).toEqual([q, true]);
    }
  });
  it("leaves ordinary searches alone", () => {
    for (const q of ["death", "die", "what happens when we die", "killing", "patience", "end of the world", "life after death", "the day of judgment", "kill", "my life is hard", "end of ramadan"]) {
      expect([q, soundsLikeCrisis(q)]).toEqual([q, false]);
    }
  });
});

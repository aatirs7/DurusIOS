import { correct, distance } from "./spell";

describe("did you mean", () => {
  it("counts a swapped pair as one edit", () => {
    expect(distance("anxiuos", "anxious", 2)).toBe(1);
  });
  it("fixes misspelled topic words", () => {
    expect(correct("i feel anxiuos")).toBe("i feel anxious");
    expect(correct("pateince")).toBe("patience");
  });
  it("leaves words it knows, numbers and Arabic alone", () => {
    expect(correct("patience")).toBeNull();
    expect(correct("2:255")).toBeNull();
    expect(correct("صبر")).toBeNull();
  });
});

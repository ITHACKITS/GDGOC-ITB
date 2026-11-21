import { describe, expect, it } from "vitest";
import { ratio, runAll } from "./contrast";

describe("contrast", () => {
  it("reproduces every desain 8.1 ratio", () => {
    const { failures } = runAll();
    expect(failures).toEqual([]);
  });
  it("black on white is 21", () => {
    expect(Math.round(ratio("#000000", "#ffffff") * 100) / 100).toBe(21);
  });
});

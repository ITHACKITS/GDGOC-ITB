import { describe, expect, it } from "vitest";
import { lintText } from "./lint-viewport";

describe("lint-viewport", () => {
  it("flags user-scalable=no and maximum-scale", () => {
    expect(lintText('<meta name="viewport" content="width=device-width, user-scalable=no">')).toHaveLength(1);
    expect(lintText("content: width=device-width, maximum-scale=1")).toHaveLength(1);
    expect(lintText("export const viewport = { userScalable: false, maximumScale: 1 };")).toHaveLength(1);
  });
  it("passes a plain viewport", () => {
    expect(lintText('<meta name="viewport" content="width=device-width, initial-scale=1">')).toHaveLength(0);
  });
});

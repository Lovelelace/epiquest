import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLoadedImage } from "./use-loaded-image";

const images: { src: string; onload: (() => void) | null }[] = [];

class FakeImage {
  src = "";
  onload: (() => void) | null = null;
  constructor() {
    images.push(this);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  images.length = 0;
});

describe("useLoadedImage", () => {
  it("keeps the previous image until the next one has loaded", () => {
    vi.stubGlobal("Image", FakeImage);
    const { result, rerender } = renderHook(({ url }) => useLoadedImage(url), {
      initialProps: { url: "/background?version=a" as string | null },
    });
    expect(result.current).toBeNull();
    act(() => images[0]?.onload?.());
    expect(result.current).toBe("/background?version=a");

    rerender({ url: "/background?version=b" });
    expect(result.current).toBe("/background?version=a");
    act(() => images[1]?.onload?.());
    expect(result.current).toBe("/background?version=b");

    rerender({ url: null });
    expect(result.current).toBeNull();
  });
});

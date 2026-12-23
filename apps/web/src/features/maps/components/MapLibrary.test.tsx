import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapLibrary } from "./MapLibrary";
import { CAMPAIGN_ID, mockMapApi, savedMap } from "./test-library";

const router = { push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  router.push.mockReset();
});

describe("MapLibrary", () => {
  it("lists the campaign's maps with their size", async () => {
    mockMapApi([
      savedMap(),
      savedMap({ id: "5b1c1b7e-3c1a-4d55-9f0e-1a2b3c4d5e6f", name: "Crypt" }),
    ]);
    render(<MapLibrary campaignId={CAMPAIGN_ID} demoUserId="demo-gm" />);
    expect(await screen.findByRole("heading", { name: "Goblin Cave" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Crypt" })).toBeTruthy();
    expect(screen.getAllByText("6 × 4 squares")).toHaveLength(2);
  });

  it("creates a map and opens it in the editor", async () => {
    mockMapApi([]);
    render(<MapLibrary campaignId={CAMPAIGN_ID} demoUserId="demo-gm" />);
    await screen.findByText("No map yet: create the first one above.");
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Old Mill" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create and draw it" }));
    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(
        `/campaigns/${CAMPAIGN_ID}/maps/9c4f4eab-6f4d-4a88-8c3b-4d5e6f708192?user=demo-gm`,
      ),
    );
  });

  it("deletes a map after confirmation", async () => {
    mockMapApi();
    vi.stubGlobal("confirm", () => true);
    render(<MapLibrary campaignId={CAMPAIGN_ID} demoUserId="demo-gm" />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete Goblin Cave" }));
    expect(await screen.findByText('Map "Goblin Cave" deleted.')).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Goblin Cave" })).toBeNull();
  });
});

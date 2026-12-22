import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import { tableUsesImage } from "./table-maps.js";

describe("tableUsesImage", () => {
  const imageId = "22222222-2222-4222-8222-222222222222";
  const demo = createDemoTableState();
  const noSavePoint = { usesImage: () => Promise.resolve(false) };

  it("says the table uses the picture it shows", async () => {
    const shown = { ...demo, map: { ...demo.map, backgroundImageId: imageId } };
    const uses = tableUsesImage({ get: () => shown }, noSavePoint);
    expect(await uses(demo.campaignId, imageId)).toBe(true);
  });

  it("asks the save points when the table shows another picture or none", async () => {
    const empty = { get: () => undefined };
    expect(await tableUsesImage(empty, noSavePoint)(demo.campaignId, imageId)).toBe(false);
    const saved = {
      usesImage: (_campaignId: string, id: string) => Promise.resolve(id === imageId),
    };
    expect(await tableUsesImage({ get: () => demo }, saved)(demo.campaignId, imageId)).toBe(true);
  });
});

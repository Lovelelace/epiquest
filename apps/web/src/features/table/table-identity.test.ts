import { describe, expect, it } from "vitest";
import { DEMO_CAMPAIGN_ID } from "./demo";
import { playersViewHref, tableIdentityFrom } from "./table-identity";

const GAME = "11111111-1111-4111-8111-111111111111";

describe("tableIdentityFrom", () => {
  it("uses the session at a real game, whatever the address says", () => {
    expect(tableIdentityFrom(GAME, { user: "demo-gm" })).toBeUndefined();
  });

  it("uses the demo user of the address at the demo table, the demo GM by default", () => {
    expect(tableIdentityFrom(DEMO_CAMPAIGN_ID, { user: "demo-player-1" })).toBe("demo-player-1");
    expect(tableIdentityFrom(DEMO_CAMPAIGN_ID, { user: ["demo-player-2"] })).toBe("demo-player-2");
    expect(tableIdentityFrom(DEMO_CAMPAIGN_ID, {})).toBe("demo-gm");
  });
});

describe("playersViewHref", () => {
  it("keeps the demo user only at the demo table", () => {
    expect(playersViewHref(GAME, undefined)).toBe(`/campaigns/${GAME}/players`);
    expect(playersViewHref(DEMO_CAMPAIGN_ID, "demo-gm")).toBe(
      `/campaigns/${DEMO_CAMPAIGN_ID}/players?user=demo-gm`,
    );
  });
});

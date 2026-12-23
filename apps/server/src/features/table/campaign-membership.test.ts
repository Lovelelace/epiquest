import { describe, expect, it } from "vitest";
import { CampaignDirectory, type CampaignMembersSource } from "./campaign-membership.js";

const CAMPAIGN = "0b6f2c1e-8a4d-4c3b-9e2f-1a2b3c4d5e6f";

type Members = Awaited<ReturnType<CampaignMembersSource["tableMembersOf"]>>;

/** A source whose reads finish when the test says so, in any order. */
function controlledSource() {
  const pending: ((members: Members) => void)[] = [];
  const source: CampaignMembersSource = {
    tableMembersOf: () => new Promise<Members>((resolve) => pending.push(resolve)),
    tableSettingsOf: () => Promise.resolve({ playersMoveTokens: false }),
  };
  return { source, pending };
}

const lea: Members[number] = {
  userId: "lea",
  role: "player",
  displayName: "Léa",
  characterId: null,
};

describe("CampaignDirectory", () => {
  it("keeps the newest read when an older one finishes last", async () => {
    const { source, pending } = controlledSource();
    const directory = new CampaignDirectory(source);

    // Read before Léa was removed, then read after.
    const before = directory.load(CAMPAIGN);
    const after = directory.load(CAMPAIGN);
    pending[1]?.([]);
    await after;
    pending[0]?.([lea]);
    await before;

    expect(directory.roleOf("lea", CAMPAIGN)).toBeNull();
  });

  it("applies reads that finish in order", async () => {
    const { source, pending } = controlledSource();
    const directory = new CampaignDirectory(source);

    const first = directory.load(CAMPAIGN);
    pending[0]?.([]);
    await first;
    const second = directory.load(CAMPAIGN);
    pending[1]?.([lea]);
    await second;

    expect(directory.roleOf("lea", CAMPAIGN)).toBe("player");
  });
});

import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { describe, expect, it, vi } from "vitest";
import { RollRefusedError } from "@/features/dice";
import { gmState } from "./test-fixtures";
import { DEFAULT_ROLL_LABEL, rollAsPlayer, rollAtTable } from "./table-roll";

const secret = gmState.rolls[1]!;

describe("rollAtTable", () => {
  it("envoie une intention de jet et renvoie le jet tiré par le serveur", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: secret } satisfies TableAck);
    const roll = rollAtTable(send, gmState.campaignId, "gm");
    const result = await roll({ expression: "1d20 + 6", label: "Discrétion du chef" });
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.roll, {
      campaignId: gmState.campaignId,
      label: "Discrétion du chef",
      expression: "1d20 + 6",
      visibility: "gm",
    });
    expect(result).toEqual({
      id: secret.id,
      label: secret.label,
      expression: secret.expression,
      total: secret.total,
      groups: secret.groups,
      detail: secret.detail,
      rolledAt: secret.rolledAt,
    });
  });

  it("donne un intitulé par défaut, exigé par la table", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: secret });
    await rollAtTable(send, gmState.campaignId, "public")({ expression: "1d20" });
    expect(send.mock.calls[0]![1]).toMatchObject({
      label: DEFAULT_ROLL_LABEL,
      visibility: "public",
    });
  });

  it("transmet le refus du serveur avec son message", async () => {
    const send = vi.fn().mockResolvedValue({
      ok: false,
      error: { code: "FORBIDDEN", message: "Cette action est réservée au MJ." },
    } satisfies TableAck);
    const roll = rollAtTable(send, gmState.campaignId, "public");
    await expect(roll({ expression: "1d20" })).rejects.toEqual(
      new RollRefusedError("Cette action est réservée au MJ."),
    );
  });
});

describe("rollAsPlayer", () => {
  it("envoie un jet de joueur, sans visibilité : il est toujours public", async () => {
    const roll = { ...gmState.rolls[0]! };
    const send = vi.fn().mockResolvedValue({ ok: true, roll } satisfies TableAck);
    const result = await rollAsPlayer(send, gmState.campaignId)({ expression: "1d20 + 5" });
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.playerRoll, {
      campaignId: gmState.campaignId,
      label: DEFAULT_ROLL_LABEL,
      expression: "1d20 + 5",
    });
    expect(result.total).toBe(roll.total);
  });

  it("transmet le refus du serveur", async () => {
    const send = vi.fn().mockResolvedValue({
      ok: false,
      error: { code: "NOT_JOINED", message: "Rejoignez d'abord la table de cette campagne." },
    } satisfies TableAck);
    await expect(
      rollAsPlayer(send, gmState.campaignId)({ expression: "1d20" }),
    ).rejects.toBeInstanceOf(RollRefusedError);
  });
});

import type { CampaignId, TableState } from "@epiquest/schemas";

/**
 * Access to a campaign's table state. Interface eventually provided by the maps and fog
 * feature (ARCH-14, ARCH-16); synchronization only knows this interface.
 */
export interface TableStateStore {
  get(campaignId: CampaignId): TableState | undefined;
  save(state: TableState): void;
}

export const TABLE_STATE_STORE = Symbol("TABLE_STATE_STORE");

/**
 * In-memory store: the state is lost when the server restarts.
 * TODO(#50): replace with the maps and fog feature's storage.
 */
export class InMemoryTableStateStore implements TableStateStore {
  private readonly states = new Map<CampaignId, TableState>();

  constructor(initialStates: readonly TableState[] = []) {
    for (const state of initialStates) this.save(state);
  }

  get(campaignId: CampaignId): TableState | undefined {
    return this.states.get(campaignId);
  }

  save(state: TableState): void {
    this.states.set(state.campaignId, state);
  }
}

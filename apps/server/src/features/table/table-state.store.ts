import { tableStateSchema, type CampaignId, type TableState } from "@epiquest/schemas";
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { TABLE_STATE_REPOSITORY, type TableStateRepository } from "./table-state.repository.js";

/**
 * Access to a campaign's table state. Interface eventually provided by the maps and fog
 * feature (ARCH-14, ARCH-16); synchronization only knows this interface.
 */
export interface TableStateStore {
  get(campaignId: CampaignId): TableState | undefined;
  save(state: TableState): void;
  /** Deletes a deleted game's table, from memory and from where it is saved. */
  forget(campaignId: CampaignId): Promise<void>;
}

export const TABLE_STATE_STORE = Symbol("TABLE_STATE_STORE");

/** In-memory store, for tests: the state is lost when the server stops. */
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

  forget(campaignId: CampaignId): Promise<void> {
    this.states.delete(campaignId);
    return Promise.resolve();
  }
}

/** Tables a fresh database starts with (the demo campaign). */
export const DEFAULT_TABLE_STATES = Symbol("DEFAULT_TABLE_STATES");

/** How long changes wait before being written: a burst of moves makes one write. */
const WRITE_DELAY_MS = 200;
/** How long to wait before trying again after a failed write. */
const RETRY_DELAY_MS = 2000;

/**
 * Tables kept in memory while the server runs, so that every action stays synchronous and fast,
 * and saved in the database behind it: loaded when the server starts, each change written shortly
 * after it happens (the latest state of each table, in order), everything flushed when the server
 * stops. A failed write is logged and tried again; the table goes on meanwhile.
 */
@Injectable()
export class PersistentTableStateStore implements TableStateStore, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PersistentTableStateStore.name);
  private readonly memory = new InMemoryTableStateStore();
  private readonly pending = new Map<CampaignId, TableState>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(
    @Inject(TABLE_STATE_REPOSITORY) private readonly repository: TableStateRepository,
    @Inject(DEFAULT_TABLE_STATES) private readonly defaults: readonly TableState[],
  ) {}

  async onModuleInit(): Promise<void> {
    for (const stored of await this.repository.loadAll()) {
      const parsed = tableStateSchema.safeParse(stored);
      if (parsed.success) this.memory.save(parsed.data);
      else
        this.logger.warn(
          `Ignoring a stored table that is no longer valid: ${parsed.error.message}`,
        );
    }
    for (const state of this.defaults) {
      if (this.memory.get(state.campaignId) === undefined) this.save(state);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.flush();
  }

  get(campaignId: CampaignId): TableState | undefined {
    return this.memory.get(campaignId);
  }

  save(state: TableState): void {
    this.memory.save(state);
    this.pending.set(state.campaignId, state);
    this.schedule(WRITE_DELAY_MS);
  }

  async forget(campaignId: CampaignId): Promise<void> {
    void this.memory.forget(campaignId);
    this.pending.delete(campaignId);
    // After any write already under way, so that it cannot bring the row back.
    this.writing = this.writing.then(() => this.repository.delete(campaignId));
    await this.writing;
  }

  /** Writes every pending change now; resolves once they are in the database (or failed). */
  async flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const states = [...this.pending.values()];
    this.pending.clear();
    this.writing = this.writing.then(() => this.write(states));
    await this.writing;
  }

  private schedule(delay: number): void {
    if (this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, delay);
  }

  private async write(states: readonly TableState[]): Promise<void> {
    for (const state of states) {
      try {
        await this.repository.upsert(state);
      } catch (error) {
        // A game deleted while its table was being written: nothing left to save.
        if (this.memory.get(state.campaignId) === undefined) continue;
        this.logger.warn(
          `Could not save the table of campaign ${state.campaignId}: ${String(error)}`,
        );
        // Try again later, unless a newer state is already waiting.
        if (!this.pending.has(state.campaignId)) this.pending.set(state.campaignId, state);
        this.schedule(RETRY_DELAY_MS);
      }
    }
  }
}

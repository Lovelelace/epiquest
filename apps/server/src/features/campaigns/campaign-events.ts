import { Injectable } from "@nestjs/common";

type Listener = (campaignId: string) => void;

/**
 * Says when a game changed (settings, members, invitations), so that the lobby gateway can tell
 * the open lobbies. The services call `changed` after each change is saved.
 */
@Injectable()
export class CampaignEvents {
  private readonly listeners = new Set<Listener>();

  changed(campaignId: string): void {
    for (const listener of this.listeners) listener(campaignId);
  }

  /** Calls `listener` after each change; returns the function that stops it. */
  onChanged(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

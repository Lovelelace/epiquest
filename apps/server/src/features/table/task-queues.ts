/**
 * Runs tasks one after the other for the same key, in order of arrival; different keys run side
 * by side. The table saves its state asynchronously: without this, two actions arriving together
 * would both start from the same state and one change would be lost.
 */
export class TaskQueues {
  private readonly tails = new Map<string, Promise<unknown>>();

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const result = previous.then(task, task);
    const tail = result.catch(() => undefined);
    this.tails.set(key, tail);
    void tail.then(() => {
      if (this.tails.get(key) === tail) this.tails.delete(key);
    });
    return result;
  }
}

import { describe, expect, it } from "vitest";
import { TaskQueues } from "./task-queues.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("TaskQueues", () => {
  it("runs the tasks of one key one after the other, in order", async () => {
    const queues = new TaskQueues();
    const log: string[] = [];
    const task = (name: string) => async () => {
      log.push(`${name} starts`);
      await tick();
      log.push(`${name} ends`);
      return name;
    };
    const results = await Promise.all([queues.run("a", task("1")), queues.run("a", task("2"))]);
    expect(results).toEqual(["1", "2"]);
    expect(log).toEqual(["1 starts", "1 ends", "2 starts", "2 ends"]);
  });

  it("keeps going after a failed task", async () => {
    const queues = new TaskQueues();
    const failed = queues.run("a", () => Promise.reject(new Error("boom")));
    const next = queues.run("a", () => Promise.resolve("ok"));
    await expect(failed).rejects.toThrow("boom");
    await expect(next).resolves.toBe("ok");
  });

  it("does not make different keys wait for each other", async () => {
    const queues = new TaskQueues();
    const log: string[] = [];
    let release!: () => void;
    const slow = queues.run("a", () => new Promise<void>((resolve) => (release = resolve)));
    await queues.run("b", () => Promise.resolve(log.push("b")));
    expect(log).toEqual(["b"]);
    release();
    await slow;
  });
});

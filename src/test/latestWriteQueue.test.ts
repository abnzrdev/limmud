import { describe, expect, it } from "vitest";
import { createLatestWriteQueue } from "../lib/latestWriteQueue";

describe("latest write queue", () => {
  it("lets a newer global config snapshot finish after an older in-flight write", async () => {
    const written: string[] = [];
    let releaseFirst: () => void = () => undefined;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let calls = 0;
    const enqueue = createLatestWriteQueue(async (value: string) => {
      calls += 1;
      if (calls === 1) await first;
      written.push(value);
    });

    const older = enqueue("ledger-1");
    while (calls === 0) await Promise.resolve();
    const newer = enqueue("ledger-2");
    releaseFirst();
    await Promise.all([older, newer]);

    expect(written).toEqual(["ledger-1", "ledger-2"]);
  });

  it("collapses snapshots that arrive before the first write starts", async () => {
    const written: string[] = [];
    const enqueue = createLatestWriteQueue(async (value: string) => {
      written.push(value);
    });

    const first = enqueue("ledger-1");
    const second = enqueue("ledger-2");
    await Promise.all([first, second]);

    expect(written).toEqual(["ledger-2"]);
  });

  it("retries the latest snapshot after a failed write", async () => {
    const written: string[] = [];
    let calls = 0;
    const enqueue = createLatestWriteQueue(async (value: string) => {
      calls += 1;
      if (calls === 1) throw new Error("disk full");
      written.push(value);
    });

    await expect(enqueue("ledger-1")).rejects.toThrow("disk full");
    await enqueue("ledger-2");

    expect(written).toEqual(["ledger-2"]);
  });
});

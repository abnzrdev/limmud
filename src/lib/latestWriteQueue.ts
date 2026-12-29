export function createLatestWriteQueue<T>(write: (value: T) => Promise<void>) {
  let latest: T | undefined;
  let pending = false;
  let chain = Promise.resolve();

  return (value: T) => {
    latest = value;
    pending = true;
    const turn = chain.then(async () => {
      if (!pending) return;
      const snapshot = latest as T;
      pending = false;
      try {
        await write(snapshot);
      } catch (error) {
        pending = true;
        throw error;
      }
    });
    chain = turn.then(
      () => undefined,
      () => undefined,
    );
    return turn;
  };
}

type DependencyCheck = () => Promise<unknown>;

export function createReadiness(checks: readonly DependencyCheck[], timeoutMs = 1_000, minIntervalMs = 500) {
  let started = false;
  let lastResult = false;
  let nextCheckAt = 0;
  let active: Promise<boolean> | undefined;

  return {
    markStarted(): void {
      started = true;
    },

    async check(): Promise<boolean> {
      if (!started) return false;
      if (!active && performance.now() < nextCheckAt) return lastResult;
      if (!active) {
        let timer: ReturnType<typeof setTimeout>;
        const deadline = new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), timeoutMs);
        });
        // Keep one probe in flight even if a dependency outlives the deadline.
        // allSettled also prevents a failed dependency from freeing the slot early.
        const dependencies = Promise.allSettled(checks.map((check) => Promise.resolve().then(check)))
          .then((results) => results.every((result) => result.status === "fulfilled"))
          .finally(() => {
            clearTimeout(timer);
            active = undefined;
          });
        active = Promise.race([dependencies, deadline]).then((ready) => {
          lastResult = ready;
          nextCheckAt = performance.now() + minIntervalMs;
          return ready;
        });
      }

      return active;
    },
  };
}

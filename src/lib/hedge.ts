/**
 * 첫 시도가 늦으면 기다리는 동안 다음 시도를 함께 시작하고, 먼저 성공한 결과를 쓴다.
 * 시도가 실패하면 바로 다음 시도로 넘어간다. fatal이면 더 시도하지 않는다.
 */
export function firstSuccess<T>(
  attempts: ((signal: AbortSignal) => Promise<T>)[],
  opts: { waitMs: number; fatal?: (e: unknown) => boolean },
): Promise<T> {
  return new Promise((resolve, reject) => {
    const controllers: AbortController[] = [];
    let next = 0;
    let running = 0;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done();
      controllers.forEach((c) => c.abort()); // 늦게 오는 응답은 끊는다
    };
    const start = () => {
      if (settled || next >= attempts.length) return;
      const attempt = attempts[next++];
      const controller = new AbortController();
      controllers.push(controller);
      running++;
      clearTimeout(timer);
      timer = setTimeout(start, opts.waitMs);
      attempt(controller.signal).then(
        (value) => finish(() => resolve(value)),
        (e) => {
          running--;
          if (settled) return;
          if (opts.fatal?.(e)) finish(() => reject(e));
          else if (next < attempts.length) start();
          else if (running === 0) finish(() => reject(e));
        },
      );
    };
    start();
  });
}

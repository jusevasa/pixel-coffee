function combine(first: AbortSignal, second: AbortSignal): AbortSignal {
  const combined = new AbortController();
  if (first.aborted) {
    combined.abort(first.reason);
    return combined.signal;
  }
  if (second.aborted) {
    combined.abort(second.reason);
    return combined.signal;
  }
  const onFirst = () => {
    second.removeEventListener('abort', onSecond);
    combined.abort(first.reason);
  };
  const onSecond = () => {
    first.removeEventListener('abort', onFirst);
    combined.abort(second.reason);
  };
  first.addEventListener('abort', onFirst, { once: true });
  second.addEventListener('abort', onSecond, { once: true });
  return combined.signal;
}

export function withTimeout(signal: AbortSignal | null | undefined, ms: number): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? combine(signal, timeout) : timeout;
}

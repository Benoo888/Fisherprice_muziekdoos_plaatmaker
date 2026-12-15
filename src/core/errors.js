// Error with a translation key. `message` stays Dutch (used by Node tests and as fallback);
// the web UI translates `key` + `params` with t(). A param may itself be an AppError.
export class AppError extends Error {
  constructor(key, params, message) {
    super(message);
    this.name = 'AppError';
    this.key = key;
    this.params = params ?? {};
  }
}

// Plain-object form that survives postMessage.
export function serializeError(err) {
  return {
    message: err?.message ?? String(err),
    key: err?.key,
    params: serializeParams(err?.params),
  };
}

function serializeParams(params) {
  if (!params) return undefined;
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, v instanceof Error ? serializeError(v) : v]));
}

export function deserializeError(data) {
  return new AppError(data.key, data.params, data.message);
}

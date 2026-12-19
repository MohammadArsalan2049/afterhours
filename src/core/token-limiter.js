export function estimateTokens(text) {
  return Math.ceil(String(text ?? "").length / 4);
}

export class TokenLimiter {
  constructor({
    tpm = 250_000,
    headroom = 0.3,
    windowMs = 60_000,
    now = Date.now,
    sleep = ms => new Promise(r => setTimeout(r, ms))
  } = {}) {
    this.tpm = tpm;
    this.headroom = headroom;
    this.windowMs = windowMs;
    this.now = now;
    this.sleep = sleep;
    this.effectiveLimit = Math.floor(tpm * (1 - headroom));
    this.entries = [];
  }

  _prune(currentTime) {
    const cutoff = currentTime - this.windowMs;
    this.entries = this.entries.filter(e => e.ts > cutoff);
  }

  record(tokens) {
    const currentTime = this.now();
    this._prune(currentTime);
    this.entries.push({ ts: currentTime, tokens: Number(tokens) || 0 });
  }

  usageInWindow() {
    const currentTime = this.now();
    this._prune(currentTime);
    return this.entries.reduce((sum, e) => sum + e.tokens, 0);
  }

  waitMs(estimate = 0) {
    const currentTime = this.now();
    this._prune(currentTime);
    const currentUsage = this.entries.reduce((sum, e) => sum + e.tokens, 0);

    if (currentUsage + estimate <= this.effectiveLimit) {
      return 0;
    }

    if (estimate > this.effectiveLimit) {
      if (this.entries.length === 0) return 0;
      const oldest = this.entries[0];
      const targetTime = oldest.ts + this.windowMs;
      return Math.max(0, targetTime - currentTime);
    }

    // Walk entries oldest-first accumulating freed tokens
    let freed = 0;
    const targetFreed = (currentUsage + estimate) - this.effectiveLimit;
    for (const entry of this.entries) {
      freed += entry.tokens;
      if (freed >= targetFreed) {
        const targetTime = entry.ts + this.windowMs;
        return Math.max(0, targetTime - currentTime);
      }
    }

    if (this.entries.length > 0) {
      const oldest = this.entries[0];
      return Math.max(0, (oldest.ts + this.windowMs) - currentTime);
    }
    return 0;
  }

  async acquire(estimate = 0) {
    let waitedTotal = 0;
    while (true) {
      const w = this.waitMs(estimate);
      if (w <= 0) break;
      await this.sleep(w);
      waitedTotal += w;
    }
    this.record(estimate);
    return waitedTotal;
  }
}

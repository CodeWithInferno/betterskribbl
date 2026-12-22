/** At most `limit` uses per key in each window. */
export class RateLimit {
  private readonly limit: number
  private counts = new Map<string, number>()

  constructor(limit: number, windowMs: number) {
    this.limit = limit
    setInterval(() => (this.counts = new Map()), windowMs).unref()
  }

  allow(key: string): boolean {
    const count = (this.counts.get(key) ?? 0) + 1
    this.counts.set(key, count)
    return count <= this.limit
  }
}

/** Allows a burst of `size`, refilled at `perSecond`. */
export class TokenBucket {
  private readonly size: number
  private readonly perSecond: number
  private tokens: number
  private updatedAt = Date.now()

  constructor(size: number, perSecond: number) {
    this.size = size
    this.perSecond = perSecond
    this.tokens = size
  }

  take(): boolean {
    const now = Date.now()
    this.tokens = Math.min(this.size, this.tokens + ((now - this.updatedAt) / 1000) * this.perSecond)
    this.updatedAt = now
    if (this.tokens < 1) return false
    this.tokens--
    return true
  }
}

/**
 * Creates a sliding-window IP rate limiter middleware for Express.
 * Enforces both a short burst window and a longer hourly window.
 * @param {object} [options]
 * @param {number} [options.minuteMax=15] - Max requests per 60 seconds per IP.
 * @param {number} [options.hourMax=60] - Max requests per 60 minutes per IP.
 * @returns {import('express').RequestHandler}
 */
export function createRateLimiter({ minuteMax = 15, hourMax = 60 } = {}) {
  const MINUTE_MS = 60 * 1000;
  const HOUR_MS = 60 * 60 * 1000;
  const buckets = new Map();

  // Periodically prune stale IP records to keep memory bounded.
  const pruneTimer = setInterval(() => {
    const cutoff = Date.now() - HOUR_MS;
    for (const [ip, timestamps] of buckets.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        buckets.delete(ip);
      } else {
        buckets.set(ip, recent);
      }
    }
  }, 5 * MINUTE_MS);
  pruneTimer.unref();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const recentHour = (buckets.get(clientIp) || []).filter(
      (ts) => ts > now - HOUR_MS
    );
    const recentMinute = recentHour.filter((ts) => ts > now - MINUTE_MS);

    if (recentMinute.length >= minuteMax || recentHour.length >= hourMax) {
      const retryAfterSeconds =
        recentMinute.length >= minuteMax
          ? Math.max(1, Math.ceil((recentMinute[0] + MINUTE_MS - now) / 1000))
          : Math.max(1, Math.ceil((recentHour[0] + HOUR_MS - now) / 1000));

      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment before asking another question.',
      });
    }

    recentHour.push(now);
    buckets.set(clientIp, recentHour);
    return next();
  };
}

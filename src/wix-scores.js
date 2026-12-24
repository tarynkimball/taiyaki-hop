const leaderboardURL = 'https://localkonbini.wixsite.com/localkonbini/_functions/taiyaki';
const retryWindow = 20 * 60 * 1000;
const pendingPrefix = 'taiyaki.wix.pending.v1.';

class WixScores {
  pending = new Map();
  online = false;
  temporary = false;

  start(status, settled) {
    this.status = status;
    this.settled = settled;
    this.status(false);
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(pendingPrefix)) continue;
        const item = parseStored(localStorage.getItem(key));
        const remaining = item?.expires - Date.now();
        if (validEntry(item) && key === pendingPrefix + item.runId &&
            Number.isSafeInteger(item.expires) && remaining > 0 && remaining <= retryWindow) {
          const { runId, initials, score, expires } = item;
          this.track({ runId, initials, score, expires });
        } else localStorage.removeItem(key);
      }
    } catch {
      this.temporary = true;
    }
    window.addEventListener('offline', () => this.connection(false));
    window.addEventListener('online', () => this.reconnect());
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) this.reconnect();
    });
    this.reconnect();
  }

  track(item) {
    this.pending.set(item.runId, item);
    item.expiryTimer = setTimeout(() => this.forget(item), item.expires - Date.now());
  }

  reconnect() {
    this.request();
    for (const item of this.pending.values()) this.attempt(item);
  }

  connection(online) {
    clearTimeout(this.probe);
    this.online = online && navigator.onLine;
    this.status(this.online);
    if (!this.online) this.probe = setTimeout(() => this.reconnect(), 60000);
  }

  async request(payload, highlight) {
    if (!navigator.onLine) {
      this.connection(false);
      return null;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const url = leaderboardURL + (highlight ? '?run=' + encodeURIComponent(highlight) : '');
      const res = await fetch(url, {
        signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
        ...(payload && {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      });
      const data = await res.json();
      if (payload && [400, 409, 415, 422].includes(res.status) && data.error) {
        this.connection(true);
        return { error: data.error };
      }
      if (payload && res.status === 429) return null;
      if (!res.ok || !Array.isArray(data.rows) || data.rows.length > 10 ||
          !data.rows.every(validEntry) ||
          !Number.isInteger(data.highlight) || data.highlight < -1 || data.highlight >= data.rows.length ||
          typeof data.writable !== 'boolean') throw Error('Invalid board');
      if (!data.writable) data.notice = 'Read-only';
      this.connection(true);
      if (payload && data.highlight < 0) return { error: 'closed' };
      return data;
    } catch {
      this.connection(false);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  board(highlight) {
    if (this.online && navigator.onLine) return this.request(null, highlight);
  }

  submit(initials, score) {
    const item = { runId: crypto.randomUUID(), initials, score, expires: Date.now() + retryWindow };
    // Persist before sending so closing the tab during the first POST is safe.
    try {
      localStorage.setItem(pendingPrefix + item.runId, JSON.stringify(item));
    } catch {
      this.temporary = true;
    }
    this.track(item);
    return this.attempt(item, true);
  }

  forget(item) {
    clearTimeout(item.timer);
    clearTimeout(item.expiryTimer);
    this.pending.delete(item.runId);
    try {
      localStorage.removeItem(pendingPrefix + item.runId);
    } catch {}
  }

  async attempt(item, first = false) {
    if (item.busy || !this.pending.has(item.runId)) return;
    clearTimeout(item.timer);
    if (Date.now() >= item.expires) return this.forget(item);
    item.busy = true;
    const { runId, initials, score } = item;
    const result = await this.request({ runId, initials, score });
    item.busy = false;
    if (result) {
      this.forget(item);
      if (!first) this.settled(runId, result);
    } else if (Date.now() >= item.expires) {
      this.forget(item);
    } else {
      item.delay = Math.min((item.delay || 2500) * 2, 60000);
      item.timer = setTimeout(() => this.attempt(item), item.delay);
    }
    return result;
  }
}

const ScoreStore = WixScores;

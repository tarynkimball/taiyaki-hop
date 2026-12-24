// Stable sort keeps earlier submissions ahead of later ties, even in the same millisecond.
function topTen(rows) {
  return rows.sort((a, b) => b.score - a.score).slice(0, 10);
}

class LocalLeaderboard {
  constructor(storage = () => window.localStorage) {
    this.storage = storage;
    this.key = 'taiyaki.local.top10.v1';
    this.rows = [];
    this.temporary = false;
  }

  read() {
    if (this.temporary) return this.rows;
    try {
      const saved = parseStored(this.storage().getItem(this.key));
      this.rows = Array.isArray(saved) ? topTen(saved.filter(validEntry)) : [];
    } catch {
      this.temporary = true;
    }
    return this.rows;
  }

  board() {
    const rows = this.read();
    return { rows, writable: true, notice: this.notice };
  }

  get notice() {
    return this.temporary ? 'Scores may disappear on reload' : '';
  }

  // Serialize local tabs where Web Locks are available.
  async submit(initials, score, active) {
    const record = () => {
      if (!active()) return;
      return this.save(initials, score) || { rows: this.rows, notice: 'Score no longer qualifies' };
    };
    if (!navigator.locks || this.temporary) return record();
    try {
      return await navigator.locks.request(this.key, record);
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      return record();
    }
  }

  save(initials, score) {
    const rows = this.read();
    if (!validInitials(initials) || !qualifies(rows, score)) return null;
    const entry = { initials, score };
    this.rows = topTen([...rows, entry]);
    if (!this.temporary) {
      try {
        this.storage().setItem(this.key, JSON.stringify(this.rows));
      } catch {
        this.temporary = true;
      }
    }
    return { rows: this.rows, highlight: this.rows.indexOf(entry), notice: this.notice };
  }
}

const ScoreStore = LocalLeaderboard;

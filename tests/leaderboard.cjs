const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const load = (file) => readFileSync(require.resolve('../src/' + file), 'utf8');
const { LocalLeaderboard, qualifies, validInitials } = new Function(
  load('leaderboard.js') + load('local-scores.js') +
  'return { LocalLeaderboard, qualifies, validInitials };',
)();

function board() {
  let data;
  const storage = { getItem: () => data, setItem: (_, value) => (data = value) };
  return new LocalLeaderboard(() => storage);
}

test('only positive whole scores qualify', () => {
  for (const score of [0, -1, 1.5, Infinity, NaN, '1']) assert.ok(!qualifies([], score));
  assert.ok(qualifies([], 1));
});

test('first tie wins, identical runs get distinct ranks and survive reload', () => {
  const scores = board();
  assert.equal(scores.save('TAI', 42).highlight, 0);
  assert.equal(scores.save('TAI', 42).highlight, 1);
  scores.save('HOP', 42);
  const reload = new LocalLeaderboard(scores.storage);
  assert.deepEqual(reload.read().map((row) => row.initials), ['TAI', 'TAI', 'HOP']);
});

test('full board rejects ties at tenth, rechecks before save and drops displaced scores', () => {
  const scores = board();
  const other = new LocalLeaderboard(scores.storage);
  for (let i = 1; i <= 10; i++) scores.save('TAI', i);
  assert.ok(!qualifies(scores.read(), 1));
  assert.ok(qualifies(scores.read(), 2));
  assert.equal(other.save('ABC', 10).highlight, 1);
  assert.equal(scores.save('TAI', 2), null);
  assert.deepEqual(scores.read().map((row) => row.score), [10,10,9,8,7,6,5,4,3,2]);
});

test('all three-letter combinations are allowed, malformed names are rejected', () => {
  const scores = board();
  for (const name of ['AB', 'ABCD', 'aBc', 'A1C', 'ＡBC', null]) {
    assert.ok(!validInitials(name));
    assert.equal(scores.save(name, 1), null);
  }
  for (let n = 0; n < 26 ** 3; n++) {
    const letters = [676, 26, 1].map(place => 65 + Math.floor(n / place) % 26);
    assert.ok(validInitials(String.fromCharCode(...letters)));
  }
  assert.equal(scores.save('ASS', 1).rows.length, 1);
});

test('unavailable or full storage keeps session scores', () => {
  const fail = () => { throw Error('blocked'); };
  for (const storage of [fail, () => ({ getItem: () => null, setItem: fail })]) {
    const scores = new LocalLeaderboard(storage);
    scores.save('ABC', 1);
    assert.equal(scores.temporary, true);
    assert.equal(scores.read()[0].score, 1);
  }
});

test('malformed saved values cannot qualify or render', () => {
  const scores = board();
  scores.storage().setItem('', 'bad');
  assert.deepEqual(scores.read(), []);
  scores.storage().setItem('', '[null,{"initials":"<b>","score":99}]');
  assert.deepEqual(scores.read(), []);
});

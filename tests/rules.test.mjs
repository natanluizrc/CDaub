// Firestore security rules tests — run against the local emulator:
//   cd tests && npm install && npm test
// (npm test wraps: firebase emulators:exec --only firestore "node --test")
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, deleteField, collection, Timestamp } from 'firebase/firestore';

let env;
const NOW = Date.now();
const HOUR = 60 * 60 * 1000;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-daubcard',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());

// a real 5×5 card: 24 numbers (1–24) + FREE in the middle
const CARD = [...Array.from({ length: 12 }, (_, i) => i + 1), 'FREE', ...Array.from({ length: 12 }, (_, i) => i + 13)];
const ALL24 = CARD.filter(v => v !== 'FREE');
const player = (uid, name, extra = {}) => ({ id: uid, name, uid, joinedAt: NOW, card: CARD, marked: [], bingo: false, ...extra });
const room = (hostUid, extra = {}) => ({
  code: '42', callerName: 'Host', hostUid, createdAt: NOW, phase: 'lobby', drawn: [], lastDrawn: null, lastDrawnAt: null,
  players: { [hostUid]: player(hostUid, 'Host') }, winner: null, ...extra,
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/alice'), { uid: 'alice', firstSeen: NOW, lastSeen: NOW, sessionCount: 1 });
    await setDoc(doc(db, 'names/alice'), { uid: 'alice', name: 'Alice', lastActive: NOW });
    await setDoc(doc(db, 'names/oldie'), { uid: 'alice', name: 'Oldie', lastActive: NOW - HOUR });
    await setDoc(doc(db, 'names/quiet'), { uid: 'alice', name: 'Quiet', lastActive: Date.now() - 4 * 60 * 1000 });   // tab closed, no heartbeat for 4 min
    await setDoc(doc(db, 'names/recent'), { uid: 'alice', name: 'Recent', lastActive: Date.now() - 60 * 1000 });
    await setDoc(doc(db, 'sessions/42'), room('host', { phase: 'playing', drawn: [1, 2, 3, 30], players: { host: player('host', 'Host'), alice: player('alice', 'Alice') } }));
    await setDoc(doc(db, 'sessions/77'), room('host', { code: '77', createdAt: NOW - 5 * HOUR }));
    await setDoc(doc(db, 'sessions/55'), room('host', { code: '55', createdAt: NOW - HOUR, hostSeen: Date.now() - 4 * 60 * 1000 }));   // host tab closed
    await setDoc(doc(db, 'sessions/66'), room('host', { code: '66', createdAt: NOW - HOUR, hostSeen: Date.now() - 30 * 1000 }));      // long game, host alive
  });
});

const anon  = () => env.unauthenticatedContext().firestore();
const as    = (uid) => env.authenticatedContext(uid).firestore();

// ---------- no login = no data ----------
test('unauthenticated: cannot read or list anything', async () => {
  for (const p of ['users/alice', 'names/alice', 'sessions/42']) await assertFails(getDoc(doc(anon(), p)));
  for (const c of ['users', 'names', 'sessions']) await assertFails(getDocs(collection(anon(), c)));
});
test('unauthenticated: cannot write anything', async () => {
  await assertFails(deleteDoc(doc(anon(), 'sessions/42')));
  await assertFails(deleteDoc(doc(anon(), 'names/alice')));
  await assertFails(setDoc(doc(anon(), 'users/x'), { uid: 'x' }));
});

// ---------- users ----------
test('users: only the owner reads their doc; nobody lists', async () => {
  await assertSucceeds(getDoc(doc(as('alice'), 'users/alice')));
  await assertFails(getDoc(doc(as('bob'), 'users/alice')));
  await assertFails(getDocs(collection(as('alice'), 'users')));
});
test('users: cannot write someone else’s doc or extra fields', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'users/bob'), { uid: 'bob', firstSeen: NOW, lastSeen: NOW, sessionCount: 1 }));
  await assertFails(setDoc(doc(as('bob'), 'users/alice'), { uid: 'alice', sessionCount: 99 }));
  await assertFails(setDoc(doc(as('bob'), 'users/bob'), { uid: 'bob', email: 'x@y.z' }));
  await assertFails(deleteDoc(doc(as('alice'), 'users/alice')));
});

// ---------- names ----------
test('names: cannot list all reserved names', async () => {
  await assertFails(getDocs(collection(as('bob'), 'names')));
  await assertSucceeds(getDoc(doc(as('bob'), 'names/alice')));
});
test('names: claim own name, valid shape only', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'names/bob'), { uid: 'bob', name: 'Bob', lastActive: NOW }));
  await assertFails(setDoc(doc(as('bob'), 'names/carl'), { uid: 'carl', name: 'Carl', lastActive: NOW }));      // other uid
  await assertFails(setDoc(doc(as('bob'), 'names/x'), { uid: 'bob', name: 'X', lastActive: NOW }));            // too short
  await assertFails(setDoc(doc(as('bob'), 'names/bobby'), { uid: 'bob', name: 'Bob', lastActive: NOW }));      // id ≠ name
});
test('names: optional expireAt (TTL) must be a timestamp', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'names/bob'), { uid: 'bob', name: 'Bob', lastActive: NOW, expireAt: Timestamp.fromMillis(NOW + HOUR) }));
  await assertFails(setDoc(doc(as('carl'), 'names/carl'), { uid: 'carl', name: 'Carl', lastActive: NOW, expireAt: NOW + HOUR }));
});
test('names: cannot steal an active name, can take an expired one', async () => {
  await assertFails(setDoc(doc(as('bob'), 'names/alice'), { uid: 'bob', name: 'Alice', lastActive: NOW }));
  await assertSucceeds(setDoc(doc(as('bob'), 'names/oldie'), { uid: 'bob', name: 'Oldie', lastActive: NOW }));
});
test('names: freed after 3 min without heartbeat', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'names/quiet'), { uid: 'bob', name: 'Quiet', lastActive: Date.now() }));
  await assertFails(setDoc(doc(as('bob'), 'names/recent'), { uid: 'bob', name: 'Recent', lastActive: Date.now() }));
});
test('names: only the owner releases or heartbeats', async () => {
  await assertFails(deleteDoc(doc(as('bob'), 'names/alice')));
  await assertFails(updateDoc(doc(as('bob'), 'names/alice'), { lastActive: NOW + 1 }));
  await assertSucceeds(updateDoc(doc(as('alice'), 'names/alice'), { lastActive: NOW + 1 }));
  await assertSucceeds(deleteDoc(doc(as('alice'), 'names/alice')));
});

// ---------- sessions ----------
test('sessions: host creates a room only as themselves', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'sessions/10'), room('bob', { code: '10' })));
  await assertFails(setDoc(doc(as('bob'), 'sessions/11'), room('carl', { code: '11' })));
  await assertFails(setDoc(doc(as('bob'), 'sessions/abc'), room('bob', { code: 'abc' })));
});
test('sessions: guest joins with own entry only', async () => {
  await assertSucceeds(updateDoc(doc(as('bob'), 'sessions/42'), { 'players.bob': player('bob', 'Bob') }));
  await assertFails(updateDoc(doc(as('bob'), 'sessions/42'), { 'players.carl': player('carl', 'Carl') }));
});
test('sessions: guest cannot touch other players or game state', async () => {
  await assertFails(updateDoc(doc(as('bob'), 'sessions/42'), { 'players.alice.marked': [1, 2, 3] }));
  await assertFails(updateDoc(doc(as('bob'), 'sessions/42'), { 'players.alice': deleteField() }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { drawn: [1, 2, 3, 30, 4] }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { phase: 'lobby' }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { hostUid: 'alice' }));
});
test('sessions: guest daubs only drawn numbers that are on the card', async () => {
  await assertSucceeds(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice.marked': [1, 2] }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice.marked': [1, 2, 9] }));          // 9 not drawn
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice.marked': [30] }));              // drawn, not on card
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice.marked': ALL24 }));             // whole card
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice.card': [30, ...CARD.slice(1)] })); // swap card
  await assertSucceeds(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice': deleteField() }));         // leave
});
test('sessions: bingo/winner only with a full card, own name, once', async () => {
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { winner: 'Alice', 'players.alice.bingo': true, 'players.alice.marked': [1, 2, 3] }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { 'players.alice.bingo': true }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { winner: 'Alice' }));                          // no bingo flag
  await assertSucceeds(updateDoc(doc(as('host'), 'sessions/42'), { drawn: ALL24 }));                           // host draws everything
  const dup = Array(24).fill(1);
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { winner: 'Alice', 'players.alice.bingo': true, 'players.alice.marked': dup }));   // 24 marks, not distinct
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { winner: 'Host', 'players.alice.bingo': true, 'players.alice.marked': ALL24 }));  // someone else's name
  await assertSucceeds(updateDoc(doc(as('alice'), 'sessions/42'), { winner: 'Alice', 'players.alice.bingo': true, 'players.alice.marked': ALL24 }));
  await assertFails(updateDoc(doc(as('alice'), 'sessions/42'), { winner: 'Someone else' }));
});
test('sessions: joining requires a real 25-cell card and no pre-marks', async () => {
  await assertFails(updateDoc(doc(as('bob'), 'sessions/42'), { 'players.bob': player('bob', 'Bob', { card: [1, 2, 3] }) }));
  await assertFails(updateDoc(doc(as('bob'), 'sessions/42'), { 'players.bob': player('bob', 'Bob', { marked: [9] }) }));
});
test('sessions: guest can request to join a started game (pending)', async () => {
  await assertSucceeds(updateDoc(doc(as('bob'), 'sessions/42'), { 'pending.bob': { uid: 'bob', name: 'Bob', card: [], requestedAt: NOW } }));
  await assertFails(updateDoc(doc(as('bob'), 'sessions/42'), { 'pending.carl': { uid: 'carl', name: 'Carl' } }));
});
test('sessions: host runs the game; only host deletes an active room', async () => {
  await assertSucceeds(updateDoc(doc(as('host'), 'sessions/42'), { drawn: [5], lastDrawn: 5, phase: 'playing', 'players.alice': deleteField() }));
  await assertFails(deleteDoc(doc(as('alice'), 'sessions/42')));
  await assertSucceeds(deleteDoc(doc(as('host'), 'sessions/42')));
});
test('sessions: stale room can be reclaimed by a new host', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'sessions/77'), room('bob', { code: '77' })));
});
test('sessions: room is dead 3 min after the last host heartbeat, alive while it beats', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'sessions/55'), room('bob', { code: '55' })));
  await assertFails(setDoc(doc(as('bob'), 'sessions/66'), room('bob', { code: '66' })));
  await assertSucceeds(updateDoc(doc(as('host'), 'sessions/66'), { hostSeen: Date.now() }));
});
test('sessions: active room cannot be overwritten by another user', async () => {
  await assertFails(setDoc(doc(as('bob'), 'sessions/42'), room('bob')));
});

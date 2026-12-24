// Full-game simulation against the local emulators (auth + firestore), with the real rules.
// Each player is a separate Firebase app instance with its own anonymous user, and performs
// the same Firestore writes app.jsx does. Run with emulators up:
//   node simulate-game.mjs
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, deleteField, runTransaction } from 'firebase/firestore';

const PROJECT = 'nl-daubcard';
const ROOM = '33';
const log = (...a) => console.log(...a);

async function makePlayer(name) {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'fake-api-key' }, name);
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const { user } = await signInAnonymously(auth);
  return { name, uid: user.uid, db };
}
function makeCard() {
  const pool = Array.from({ length: 72 }, (_, i) => i + 1).sort(() => Math.random() - 0.5).slice(0, 24);
  const flat = []; let k = 0;
  for (let i = 0; i < 25; i++) flat.push(i === 12 ? 'FREE' : pool[k++]);
  return flat;
}
async function expectDenied(label, p) {
  try { await p; log(`  ✗ ${label}: ALLOWED (should be denied)`); process.exitCode = 1; }
  catch (e) { log(`  ✓ ${label}: denied (${e.code})`); }
}

const host = await makePlayer('SimHost');
const guests = await Promise.all(['SimAna', 'SimBia', 'SimCaio'].map(makePlayer));
const all = [host, ...guests];

// 1) claimName (transaction) for everyone
for (const p of all) {
  await runTransaction(p.db, async (tx) => {
    const ref = doc(p.db, 'names', p.name.toLowerCase());
    const snap = await tx.get(ref);
    if (snap.exists() && snap.data().uid !== p.uid) throw new Error('name-taken');
    tx.set(ref, { uid: p.uid, name: p.name, lastActive: Date.now() });
  });
}
log('names claimed:', all.map(p => p.name).join(', '));

// 2) host: generateUniqueRoom lists sessions, then creates the room
await getDocs(collection(host.db, 'sessions'));
const roomRef = (p) => doc(p.db, 'sessions', ROOM);
await setDoc(roomRef(host), { code: ROOM, callerName: host.name, hostUid: host.uid, createdAt: Date.now(), phase: 'lobby', drawn: [], lastDrawn: null, lastDrawnAt: null,
  players: { [host.uid]: { id: host.uid, name: host.name, uid: host.uid, joinedAt: Date.now(), card: [], marked: [], bingo: false } }, winner: null });
log('room created:', ROOM);

// 3) guests join (same transaction as CastScreen)
for (const g of guests) {
  g.card = makeCard();
  await runTransaction(g.db, async (tx) => {
    const snap = await tx.get(roomRef(g));
    if (snap.data().phase !== 'lobby') throw new Error('game-started');
    tx.update(roomRef(g), { [`players.${g.uid}`]: { id: g.uid, name: g.name, uid: g.uid, joinedAt: Date.now(), card: g.card, marked: [], bingo: false } });
  });
}
log('guests joined:', guests.map(g => g.name).join(', '));

// 4) host starts; draw until someone has a full card; each guest daubs after every draw
await updateDoc(roomRef(host), { phase: 'playing' });
const order = Array.from({ length: 72 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
const drawn = []; let winner = null; let lines = {};
for (const n of order) {
  drawn.push(n);
  await updateDoc(roomRef(host), { drawn: [...drawn], lastDrawn: n, lastDrawnAt: Date.now() });
  for (const g of guests) {
    const set = new Set(drawn);
    const marked = g.card.filter(v => v !== 'FREE' && set.has(v));
    const full = g.card.filter(v => v !== 'FREE').every(v => set.has(v));
    const s = (await getDoc(roomRef(g))).data();
    const upd = { [`players.${g.uid}.marked`]: marked };
    if (full && !s.winner) { upd.winner = g.name; upd[`players.${g.uid}.bingo`] = true; }
    await updateDoc(roomRef(g), upd);
    if (upd.winner) { winner = g; log(`BINGO! ${g.name} after ${drawn.length} draws`); }
  }
  if (winner) break;
}
const state = (await getDoc(roomRef(host))).data();
log('server state → winner:', state.winner, '| marked:', guests.map(g => `${g.name}=${state.players[g.uid].marked.length}`).join(' '));

// 5) abuse attempts during a live game (must all be denied)
log('abuse checks:');
const [ana, bia] = guests.filter(g => g !== winner).concat(guests).slice(0, 2);
await expectDenied('loser overwrites winner', updateDoc(roomRef(ana), { winner: ana.name }));
await expectDenied('guest edits another card', updateDoc(roomRef(ana), { [`players.${bia.uid}.marked`]: [] }));
await expectDenied('guest draws a number', updateDoc(roomRef(ana), { drawn: [1] }));
const undrawn = ana.card.filter(v => v !== 'FREE' && !drawn.includes(v));
await expectDenied('guest marks undrawn numbers (whole card)', updateDoc(roomRef(ana), { [`players.${ana.uid}.marked`]: ana.card.filter(v => v !== 'FREE') }));
if (undrawn.length) await expectDenied('guest marks one undrawn number', updateDoc(roomRef(ana), { [`players.${ana.uid}.marked`]: [undrawn[0]] }));
await expectDenied('guest flags bingo with an incomplete card', updateDoc(roomRef(ana), { [`players.${ana.uid}.bingo`]: true }));
await expectDenied('guest swaps own card', updateDoc(roomRef(ana), { [`players.${ana.uid}.card`]: bia.card }));
await expectDenied('guest deletes room', deleteDoc(roomRef(ana)));
await expectDenied('guest reads host users doc', getDoc(doc(ana.db, 'users', host.uid)));
await expectDenied('guest lists all names', getDocs(collection(ana.db, 'names')));
await expectDenied('guest frees someone else\'s name', deleteDoc(doc(ana.db, 'names', bia.name.toLowerCase())));

// 6) a guest leaves, host ends the game, everybody releases their name
await updateDoc(roomRef(bia), { [`players.${bia.uid}`]: deleteField() });
await deleteDoc(roomRef(host));
for (const p of all) await deleteDoc(doc(p.db, 'names', p.name.toLowerCase()));
log('cleanup ok: guest left, room deleted, names released');
process.exit(process.exitCode || 0);

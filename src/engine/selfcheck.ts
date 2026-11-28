// Engine self-check: `node src/engine/selfcheck.ts`. Throws on the first failure.
import { categoryOf, describe, equity, evaluate, finishOdds, headsUpEquity, outlook, outsAgainst, outsFor, spotRng, type Card } from './cards.ts';
import { SPOTS } from './facing.ts';
import { parseHands } from './history.ts';
import { decide } from './bots.ts';
import { act, newTable, pots, startHand, type Table } from './holdem.ts';
import { PRESETS } from './profiles.ts';
import { splitChips } from './chipCalc.ts';
import { combosOf, equityVsRange, pickWeighted, solverRange } from './ranges.ts';
import { CALL, HANDS, PUSH } from './pushfold.ts';

const ok = (cond: unknown, msg: string) => {
  if (!cond) throw new Error(msg);
};
// "As Kd" -> cards
const c = (s: string): Card[] =>
  s.split(' ').map((x) => '23456789TJQKA'.indexOf(x[0]) * 4 + 'shdc'.indexOf(x[1]));

// Evaluator: categories and orderings.
const cases: [string, number][] = [
  ['As Ks Qs Js Ts 2d 3c', 8], ['5h 4h 3h 2h Ah Kd Kc', 8], ['9c 9d 9h 9s 2d 3c 4h', 7],
  ['Kc Kd Kh 7s 7d 2c 3h', 6], ['Ah 9h 6h 3h 2h Kd Kc', 5], ['Ad 2c 3h 4s 5d Kc Kh', 4],
  ['Qc Qd Qh 7s 4d 2c 9h', 3], ['Qc Qd 7h 7s 4d 4c 9h', 2], ['Jc Jd 7h 8s 4d 3c 2h', 1], ['Ac Jd 7h 8s 4d 3c 2h', 0],
];
for (const [hand, cat] of cases) ok(categoryOf(evaluate(c(hand))) === cat, `${hand}: got ${describe(evaluate(c(hand)))}`);
ok(evaluate(c('Ad 2c 3h 4s 5d')) < evaluate(c('2d 3c 4h 5s 6d')), 'wheel loses to six-high straight');
ok(evaluate(c('Ac Ad Kh 7s 4d')) > evaluate(c('Ac Ad Qh Js Td')), 'pair kicker');
ok(evaluate(c('Qc Qd 7h 7s 4d 4c 9h')) === evaluate(c('Qh Qs 7c 7d 9s 2c 3d')), 'two pair uses best kicker');
ok(describe(evaluate(c('Kc Kd Kh 7s 7d'))) === 'Kings full of Sevens', 'describe full house');
const aa = equity(c('As Ah'), [], 1, 4000);
ok(aa > 0.82 && aa < 0.88, `AA vs random ~85%, got ${aa}`);

// Evaluator: outcome shares add up, a flush draw has 9 flush outs (plus pairing outs), the nuts never lose.
const unknown = (n: number): Card[][] => Array.from({ length: n }, () => []);
const o = outlook([c('As Ks'), ...unknown(3)], c('2s 7s 9d'), 0, 4000);
ok(Math.abs(o.win + o.tie + o.lose - 1) < 1e-9 && Math.abs(o.finish.reduce((a, x) => a + x, 0) - 1) < 1e-9, 'outlook shares');
ok(Math.abs(o.equity.reduce((a, x) => a + x, 0) - 1) < 1e-9, 'equities add to 1');
const known = outlook([c('As Ah'), c('Ks Kh')], [], 0, 4000);
ok(known.equity[0] > 0.78 && known.equity[0] < 0.86, `AA vs KK ~82%, got ${known.equity[0]}`);
ok(outsFor(c('As Ks'), c('2s 7s 9d')).filter((x) => x % 4 === 0).length === 9, 'flush draw outs');
ok(outlook([c('As Ks'), ...unknown(5)], c('Qs Js Ts'), 0, 500).win === 1, 'royal flush always wins');
// A9 on K95: 1,081 runouts, counted. 576 stay one pair, 405 end as two pair.
const f = finishOdds(c('As 9c'), c('Ks 9d 5d'));
ok(Math.abs(f[1] - 576 / 1081) < 1e-9 && Math.abs(f[2] - 405 / 1081) < 1e-9 && f[0] === 0 && Math.abs(f.reduce((a, x) => a + x, 0) - 1) < 1e-9, `exact finish ${f}`);
ok(finishOdds(c('As 9c'), c('Ks 9d 5d 9h'))[7] === 1 / 46, 'one river card makes quads');
const spot = [c('As 9c'), [], []];
const a = outlook(spot, c('Ks 9d 5d'), 0, 2000, spotRng(spot, c('Ks 9d 5d'))), b = outlook(spot, c('Ks 9d 5d'), 0, 2000, spotRng(spot, c('Ks 9d 5d')));
ok(a.win === b.win && a.equity[0] === b.equity[0] && a.equity[0] >= a.win, 'one spot, one answer');

// Ranges: postflop-solver's combo order, equity against a range, weighted picks.
const sr = solverRange({ AKs: 1 });
ok(sr.reduce((n, x) => n + x, 0) === 4 && sr[1319] === 1, 'AKs is 4 solver combos, As Ks at index 1319');
const vsKK = equityVsRange(c('As Ah'), [], { KK: 1, '72o': 0 }, 400);
ok(vsKK > 0.78 && vsKK < 0.86, `AA vs a KK range ~82%, got ${vsKK}`);
ok(equityVsRange(c('As Ah'), c('Ks Kd Kh 7c 2s'), { KK: 1, QQ: 1 }) === 1, 'board blocks every KK; AA full house beats QQ');
ok(pickWeighted([0, 0, 5, 0]) === 2 && pickWeighted([0, 0]) === -1, 'weighted pick');

// Push/fold equilibrium (scripts/pushfold.ts): matches the published heads-up results, about 58% shoves and 37% calls
// at 10 bb; aces always play, 72o never does at 10 bb.
const share = (T: number[][], bb: number) => HANDS.reduce((n, h, i) => n + (T[bb - 1][i] > 0 ? combosOf(h) : 0), 0) / 1326;
ok(Math.abs(share(PUSH, 10) - 0.58) < 0.03 && Math.abs(share(CALL, 10) - 0.37) < 0.03, `push/fold at 10 bb: ${share(PUSH, 10)}, ${share(CALL, 10)}`);
const aces = HANDS.indexOf('AA'), sevenDeuce = HANDS.indexOf('72o');
ok(PUSH.every((r) => r[aces] > 0) && CALL.every((r) => r[aces] > 0) && PUSH[9][sevenDeuce] < 0, 'push/fold: AA always, 72o not at 10 bb');

// Side pots: A all in 50, B all in 100, C covers 200 -> main 150, side 100, side 100 (C alone).
const t0 = newTable(['a', 'b', 'c'], 0, 1, 2);
t0.seats.forEach((s, i) => Object.assign(s, { inHand: true, committed: [50, 100, 200][i] }));
const ps = pots(t0);
ok(ps.map((x) => x.amount).join() === '150,100,100' && ps[2].eligible.join() === '2', `side pots ${JSON.stringify(ps)}`);

// Thousands of bot hands: chips are conserved, every hand finishes, stacks never go negative.
let rngSeed = 7;
const rng = () => ((rngSeed = (rngSeed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
for (const players of [2, 3, 6, 10]) {
  const ids = PRESETS.slice(0, players).map((p) => p.id);
  let t: Table = newTable(ids, 200, 1, 2);
  t.seats.forEach((s, i) => (s.stack = 40 + i * 37)); // uneven stacks force side pots
  for (let hand = 0; hand < 400; hand++) {
    for (const s of t.seats) if (s.stack === 0) s.stack = 200; // rebuy busted players
    const chips = t.seats.reduce((n, s) => n + s.stack, 0);
    t = startHand(t, rng);
    for (let steps = 0; t.street !== 'done'; steps++) {
      ok(steps < 200, 'hand never finished');
      const prof = PRESETS.find((p) => p.id === t.seats[t.toAct!].id)!;
      t = act(t, decide(t, prof, 0, rng));
    }
    const after = t.seats.reduce((n, s) => n + s.stack, 0);
    ok(after === chips, `chips ${chips} -> ${after} in hand ${hand} (${players} players)`);
    ok(t.seats.every((s) => s.stack >= 0), 'negative stack');
    ok(t.winners.length > 0, 'no winner');
  }
}
// Chip calculator: exact stacks, never more chips than the set holds.
const set = [
  { name: 'White', color: '#fff', count: 100, cents: 100 },
  { name: 'Red', color: '#d00', count: 100, cents: 500 },
  { name: 'Green', color: '#0a0', count: 50, cents: 2500 },
  { name: 'Black', color: '#000', count: 50, cents: 10000 },
];
for (const [players, buyIn] of [[6, 20000], [9, 2000], [2, 50000], [4, 1000]]) {
  const sp = splitChips(set, players, buyIn)!;
  ok(sp && sp.exact, `chip split ${players}x${buyIn} not exact: ${JSON.stringify(sp)}`);
  ok(sp.perPlayer.every((n, i) => n * players <= set[i].count), 'chip split uses more chips than the set has');
}
// Cheapest-first: no green or black needed for $200 when $1s and $5s plus greens can make it.
const strict = splitChips(set, 6, 20000, true)!;
ok(strict.exact && strict.perPlayer.join() === '15,12,5,0', `cheapest-first split ${strict.perPlayer.join()}`);
const odd = splitChips([{ name: 'Red', color: '#d00', count: 100, cents: 500 }], 4, 1200)!;
ok(!odd.exact && odd.value === 1000, `inexact split should fall back to $10, got ${JSON.stringify(odd)}`);

// Pot odds: a turned flush draw plus two overcards against queens has 15 outs of 44 rivers.
ok(outsAgainst(c('As Ks'), c('Qd Qc'), c('2s 7s 9d Jh')).length === 15, 'flush draw and overcards: 15 outs');
ok(Math.abs(headsUpEquity(c('As Ks'), c('Qd Qc'), c('2s 7s 9d Jh')) - 15 / 44) < 1e-9, 'turn equity is outs / 44');
const flopEq = headsUpEquity(c('As Ks'), c('Qd Qc'), c('2s 7s 9d'));
ok(flopEq > 0.5 && flopEq < 0.6, `flush draw and overcards vs queens on the flop ~55%, got ${flopEq}`);

// Facing a raise: aces always re-raise, 72o folds to an early open, and the big blind defends wider against the button.
for (const [key, spot] of Object.entries(SPOTS)) {
  ok(spot.nodes[0].freq[2][HANDS.indexOf('AA')] >= 95, `${key}: AA should 3-bet`);
  ok(spot.nodes.every((n) => n.freq[0].every((_, i) => Math.abs(n.freq.reduce((a, f) => a + f[i], 0) - 100) <= 2)), `${key}: frequencies add to 100`);
}
ok(SPOTS['UTG-BB'].nodes[0].freq[0][HANDS.indexOf('72o')] === 100, 'BB folds 72o to UTG');
const defend = (key: string) => HANDS.reduce((n, h, i) => n + (100 - SPOTS[key].nodes[0].freq[0][i]) * combosOf(h), 0) / 1326;
ok(defend('BTN-BB') > defend('UTG-BB') + 10, 'BB defends wider vs BTN than vs UTG');

// Hand histories: a button open that wins after a c-bet, and a big blind call that loses at showdown.
const HISTORY = `PokerStars Hand #243650178930:  Hold'em No Limit ($0.25/$0.50 USD) - 2023/03/01 12:00:00 ET
Table 'Alpha' 6-max Seat #4 is the button
Seat 1: alice ($50 in chips)
Seat 2: bob ($50 in chips)
Seat 3: carol ($50 in chips)
Seat 4: Hero ($50 in chips)
Seat 5: dave ($50 in chips)
Seat 6: erin ($50 in chips)
dave: posts small blind $0.25
erin: posts big blind $0.50
*** HOLE CARDS ***
Dealt to Hero [Ah Kd]
alice: folds
bob: folds
carol: folds
Hero: raises $0.75 to $1.25
dave: folds
erin: calls $0.75
*** FLOP *** [Ks 7d 2c]
erin: checks
Hero: bets $1.50
erin: calls $1.50
*** TURN *** [Ks 7d 2c] [9h]
erin: checks
Hero: checks
*** RIVER *** [Ks 7d 2c 9h] [3s]
erin: checks
Hero: bets $3
erin: folds
Uncalled bet ($3) returned to Hero
Hero collected $5.36 from pot
*** SUMMARY ***
Total pot $5.75 | Rake $0.39
Seat 4: Hero (button) collected ($5.36)


PokerStars Hand #243650178931:  Hold'em No Limit ($0.25/$0.50 USD) - 2023/03/01 12:01:00 ET
Table 'Alpha' 6-max Seat #2 is the button
Seat 1: alice ($50 in chips)
Seat 2: bob ($50 in chips)
Seat 3: carol ($50 in chips)
Seat 4: Hero ($52.61 in chips)
Seat 5: dave ($50 in chips)
Seat 6: erin ($50 in chips)
carol: posts small blind $0.25
Hero: posts big blind $0.50
*** HOLE CARDS ***
Dealt to Hero [7c 2d]
dave: folds
erin: folds
alice: folds
bob: raises $0.75 to $1.25
carol: folds
Hero: calls $0.75
*** FLOP *** [Qs Jh 4d]
Hero: checks
bob: bets $1.50
Hero: calls $1.50
*** TURN *** [Qs Jh 4d] [2s]
Hero: checks
bob: checks
*** RIVER *** [Qs Jh 4d 2s] [8c]
Hero: checks
bob: checks
*** SHOW DOWN ***
Hero: shows [7c 2d] (a pair of Deuces)
bob: shows [Qd Th] (a pair of Queens)
bob collected $5.36 from pot
*** SUMMARY ***`;
const [won, lost] = parseHands(HISTORY);
ok(won && lost, 'two hands parsed');
ok(won.position === 'BTN' && Math.abs(won.net - 5.22) < 1e-9 && won.rfi?.raised && won.rfi.inChart && won.cbet === true && !won.showdown, `button hand: ${JSON.stringify(won)}`);
ok(lost.position === 'BB' && Math.abs(lost.net + 5.5) < 1e-9 && lost.vpip && !lost.pfr && lost.threeBet === false && lost.showdown && !lost.wonShowdown, `big blind hand: ${JSON.stringify(lost)}`);
ok(lost.facingOpen?.spot === 'BTN-BB' && lost.facingOpen.chose === 'Call' && lost.facingOpen.best === 'Fold' && lost.facingOpen.loss > 0.1, `72o call vs BTN: ${JSON.stringify(lost.facingOpen)}`);
// Chip calculator with a color fixed by hand: 10 whites each, the other colors still make exactly $200.
const fixedSplit = splitChips(set, 6, 20000, false, [10, undefined, undefined, undefined])!;
ok(fixedSplit.perPlayer[0] === 10 && fixedSplit.exact, `fixed whites: ${JSON.stringify(fixedSplit)}`);
const tooMany = splitChips(set, 6, 20000, false, [undefined, undefined, undefined, 3])!;
ok(tooMany.perPlayer[3] === 3 && tooMany.value === 30000 && !tooMany.exact, 'fixed chips worth more than the buy-in are kept and flagged');
console.log('engine self-check passed');

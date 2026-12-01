// relics.js — the five relic slots of EMBERKEEP.
//
// Relics are earned, never bought: after a boss falls the keeper chooses
// one of two offered relics. Each one changes the rules in a visible way
// (the beacon mends itself, snuffers dim less, shellbacks crack). Five
// slots, five relics — a full set is a run-defining build.
import { RELICS } from './config.js';
import { sfx } from './audio.js';

// Offer two relics the keeper does not already hold, chosen by the run RNG.
export function offerRelics(state) {
  const held = new Set(state.relics);
  const pool = RELICS.filter((r) => !held.has(r.id));
  const offered = [];
  while (offered.length < 2 && pool.length > 0) {
    const i = Math.floor(state.rng.next() * pool.length);
    offered.push(pool.splice(i, 1)[0]);
  }
  state.relicOffer = offered;
  state.screen = 'relic';
  sfx.wave();
  return offered;
}

// Take an offered relic by id. Returns true when it was offered and free.
export function takeRelic(state, id) {
  if (!state.relicOffer) return false;
  const relic = state.relicOffer.find((r) => r.id === id);
  if (!relic) return false;
  if (state.relics.length >= 5) return false;
  state.relics.push(id);
  state.relicOffer = null;
  state.pendingRelic = false;
  sfx.buy();
  return true;
}

// One-line description of what a held relic does, for the HUD / shop footer.
export function relicSummary(state) {
  return state.relics.map((id) => {
    const r = RELICS.find((x) => x.id === id);
    return r ? r.name : id;
  });
}

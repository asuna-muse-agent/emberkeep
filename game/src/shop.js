// shop.js — the between-wave ember shop.
//
// Twelve named upgrades, bought with gold earned from kills. Prices rise
// with each level of the same upgrade. The shop opens after every wave
// clear (and after a boss falls, once a relic is chosen). Buying is a
// choice that matters: damage now, or save for Twin Lanterns?
import { UPGRADES } from './config.js';
import { sfx } from './audio.js';

export function openShop(state) {
  state.screen = 'shop';
  state.shopSelection = 0;
  sfx.shop();
}

// Price of the next level: base cost times (level + 1).
export function upgradePrice(state, up) {
  const level = state.upgrades[up.id] || 0;
  return up.base * (level + 1);
}

// Buy an upgrade by id. Returns true when the purchase went through.
export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return false;
  const level = state.upgrades[up.id] || 0;
  if (level >= up.max) return false;
  const price = upgradePrice(state, up);
  if (state.gold < price) return false;
  state.gold -= price;
  state.upgrades[up.id] = level + 1;
  up.apply(state);
  state.floaters = [];
  sfx.buy();
  return true;
}

// The shop's rows, in display order, with live price / level / afford state.
export function shopRows(state) {
  return UPGRADES.map((up) => {
    const level = state.upgrades[up.id] || 0;
    return {
      id: up.id,
      name: up.name,
      desc: up.desc,
      level,
      max: up.max,
      price: upgradePrice(state, up),
      maxed: level >= up.max,
      afford: state.gold >= upgradePrice(state, up) && level < up.max,
    };
  });
}

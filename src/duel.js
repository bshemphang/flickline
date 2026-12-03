export const DUEL_MAX_HP = 100;
export const DUEL_MISS_DAMAGE = 6;
export const DUEL_DECOY_DAMAGE = 18;

export function createDuelState() {
  return {
    playerHp: DUEL_MAX_HP,
    botHp: DUEL_MAX_HP,
    winner: null,
    chainOwner: null,
    chainOwnerUntil: 0,
    botChainIndex: 0,
  };
}

export function duelLockDurationMs(profile, distancePx) {
  const reaction = Math.max(120, Number(profile && profile.reactionMs) || 380);
  const travelPer300 = Math.max(0, Number(profile && profile.travelMsPer300Px) || 280);
  const distance = Math.max(0, Number(distancePx) || 0);
  return Math.round(Math.max(450, Math.min(1600, reaction + (distance / 300) * travelPer300 + 140)));
}

export function duelBotShouldHit(profile, actionNumber) {
  const accuracyPct = Math.max(0, Math.min(100, Number(profile && profile.accuracyPct) || 0));
  const sequence = Math.max(1, Math.floor(Number(actionNumber) || 1));
  const roll = (sequence * 37) % 100;
  return roll < accuracyPct;
}

export function applyDuelHit(state, side, kind = 'normal', overdrive = false) {
  if (!state || state.winner || !['player', 'bot'].includes(side)) return state;
  const baseDamage = kind === 'gold' ? 14 : (kind === 'chain' ? 12 : 8);
  const damage = overdrive && side === 'player' ? Math.round(baseDamage * 1.25) : baseDamage;
  const next = { ...state };
  if (side === 'player') next.botHp = Math.max(0, next.botHp - damage);
  else next.playerHp = Math.max(0, next.playerHp - damage);
  if (next.botHp === 0) next.winner = 'player';
  else if (next.playerHp === 0) next.winner = 'bot';
  return next;
}

export function applyDuelFault(state, side, kind = 'miss') {
  if (!state || state.winner || !['player', 'bot'].includes(side)) return state;
  const damage = kind === 'decoy' ? DUEL_DECOY_DAMAGE : DUEL_MISS_DAMAGE;
  const next = { ...state };
  if (side === 'player') next.playerHp = Math.max(0, next.playerHp - damage);
  else next.botHp = Math.max(0, next.botHp - damage);
  if (next.playerHp === 0) next.winner = 'bot';
  else if (next.botHp === 0) next.winner = 'player';
  return next;
}

export function duelWinnerAtTime(state) {
  if (!state) return 'draw';
  if (state.playerHp > state.botHp) return 'player';
  if (state.botHp > state.playerHp) return 'bot';
  return 'draw';
}

export function isTooLateForSteal(click, steals, now, graceMs = 200) {
  if (!click || !Array.isArray(steals)) return false;
  return steals.some((steal) => {
    const age = now - Number(steal.at);
    return age >= 0 && age <= graceMs && Math.hypot(Number(click.x) - Number(steal.x), Number(click.y) - Number(steal.y)) <= Math.max(0, Number(steal.radius) || 0) + 12;
  });
}
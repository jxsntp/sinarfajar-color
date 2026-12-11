import { isWarm, seasonDistances, seasonIds, type SeasonAxes, type SeasonId } from "./seasons";
import type { EngineCheck } from "./draping";

/**
 * Confirms the camera's season by comparison, in a draping analyst's order: warm against cool first,
 * then the nearest seasons of the chosen temperature against each other. The camera's measurements are
 * not precise enough to name one of 16 seasons, so they only pick which seasons to compare.
 */
export type DrapeShortlist = { warm: SeasonId[]; cool: SeasonId[]; camera: SeasonId };
/** A customer's pick in one comparison; null when both looked the same. */
export type DrapePick = SeasonId | null;
export const drapeRounds = 3;

/** The three nearest warm and three nearest cool seasons, and the camera's nearest overall. */
export function drapeShortlist(axes: SeasonAxes): DrapeShortlist {
  const ranked = seasonDistances(axes).map(({ season }) => season);
  return {
    warm: ranked.filter(isWarm).slice(0, 3),
    cool: ranked.filter((id) => !isWarm(id)).slice(0, 3),
    camera: ranked[0],
  };
}

const valid = (list: DrapeShortlist) =>
  list.warm.length === 3 && list.cool.length === 3 && [...list.warm, ...list.cool].every((id) => seasonIds.includes(id)) &&
  list.warm.every(isWarm) && list.cool.every((id) => !isWarm(id)) && [...list.warm, ...list.cool].includes(list.camera);

/**
 * The next pair to compare, or the confirmed season once the rounds are done. A tie keeps the camera's order.
 * Sides alternate so the camera's preferred season is not always shown on the same side.
 */
export function nextDrape(list: DrapeShortlist, picks: readonly DrapePick[]):
  { pair: [SeasonId, SeasonId]; round: number } | { season: SeasonId } {
  if (!valid(list)) throw new Error("Invalid drape shortlist");
  const cameraWarm = isWarm(list.camera);
  const first: [SeasonId, SeasonId] = cameraWarm ? [list.warm[0], list.cool[0]] : [list.cool[0], list.warm[0]];
  if (!picks.length) return { pair: first, round: 1 };
  const warm = picks[0] === null ? cameraWarm : isWarm(picks[0]);
  const side = warm ? list.warm : list.cool;
  if (picks.length === 1) return { pair: [side[1], side[0]], round: 2 };
  const leader = picks[1] === side[1] ? side[1] : side[0];
  if (picks.length === 2) return { pair: [leader, side[2]], round: 3 };
  return { season: picks[2] === side[2] ? side[2] : leader };
}

/** How the confirmed season compares with the camera's nearest: same, same temperature, or the other one. */
export function cameraAgreement(camera: SeasonId, confirmed: SeasonId): EngineCheck {
  return camera === confirmed ? "confirmed" : isWarm(camera) === isWarm(confirmed) ? "split" : "overruled";
}

/**
 * A second comparison after the customer said the confirmed season did not suit them: the same order of
 * nearest seasons, without the rejected one. The camera's season leads unless it was the one rejected.
 */
export function recheckShortlist(axes: SeasonAxes, rejected: SeasonId): DrapeShortlist {
  const ranked = seasonDistances(axes).map(({ season }) => season).filter((id) => id !== rejected);
  return {
    warm: ranked.filter(isWarm).slice(0, 3),
    cool: ranked.filter((id) => !isWarm(id)).slice(0, 3),
    camera: ranked[0],
  };
}

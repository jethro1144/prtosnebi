// The planes: how they fly, what they carry and where their parts are. Only numbers here, metres and seconds; nose is -z, right is +x.
//   sight: how far a target can be marked; wide: metres around the mark that count as "on it"; easy: metres added to the parts of the target when a person shoots; pace: speed against the old planes, for the camera, the sound and the feeling of speed;
//   mis, flares: how many missiles and flares it carries (at.rails = where the missiles hang); hide: how many times longer it takes to lock it;
//   use, fill: seconds to empty and to fill the boost tank; sep: how early the bots make way for each other;
//   hit: boxes of the parts [part, x, y, z, X, Y, Z] (null = „მერანი“ has its own); at: places for smoke, fire and vapour; icon: the plane from above.
const hp = (k = 1) => ({ eng: 62 * k, wl: 86 * k, wr: 86 * k, tail: 84 * k, hull: 110 * k }), flip = (L) => L.map(([x, y]) => [-x, y]);
const W = [[1.05, -2.3], [3.3, -2], [6.2, -1.5], [7.7, -.95], [8.2, -.2], [7.6, .15], [5.5, .5], [3.2, .85], [1.05, 1.15]];
export const MERANI = {
  id: 'merani', era: 'old', name: 'მერანი', stall: 42, corner: 92, thrust: 15.5, boost: 12, cd: 7.2e-4, ci: 1.1e-3, pitch: 1.06, push: .6, yaw: .36, roll: 3.1, gmax: 106, vmax: 260, cruise: 118, pace: 1, sight: 1050, wide: 18, grab: 42, use: 5.5, fill: 9,
  sep: { look: 200, t: 1.6, gap: 17, push: .7 }, hp: hp(), gun: { rate: 26, dmg: 8.2, speed: 860, life: 1.3, spread: .0042, heat: .155, cool: .34 }, muzzles: [[-2.9, .28, -3.1], [2.9, .28, -3.1]], hit: null,
  at: { tip: [8.2, .7, -.4], eng: [0, .2, -4], body: [0, .1, .6], leak: [0, -.5, 1.6], wing: [4.6, .4, .6], root: [2.8, .3, -2], tanks: { wl: [-2.8, .2, -.6], wr: [2.8, .2, -.6], tail: [0, .2, 2.4] }, torn: [0, .3, 3] },
  icon: { wr: [W], wl: [flip(W)], tail: [[[.5, 3.5], [.42, 4.9], [2.9, 5.5], [3, 6.2], [.4, 6.5], [0, 7.2], [-.4, 6.5], [-3, 6.2], [-2.9, 5.5], [-.42, 4.9], [-.5, 3.5]]], hull: [[[.98, -2.6], [1.0, .6], [.55, 3.4], [-.55, 3.4], [-1.0, .6], [-.98, -2.6]]], eng: [[[0, -6.6], [.55, -5.7], [.95, -4.2], [.98, -2.7], [-.98, -2.7], [-.95, -4.2], [-.55, -5.7]]] },
};
// what the jets share
const JET = { era: 'new', stall: 62, corner: 135, thrust: 22, boost: 18, cd: 3.6e-4, ci: 4.5e-4, pitch: 1.2, push: .6, yaw: .36, roll: 3.6, gmax: 190, vmax: 500, cruise: 200, pace: 1.6, sight: 1350, wide: 28, easy: 1.6, grab: 60, use: 5.5, fill: 9, sep: { look: 900, t: 2.2, gap: 34, push: 1.4 }, gun: { rate: 40, dmg: 5.4, speed: 1300, life: 1.1, spread: .004, heat: .155, cool: .34 } };
const E = [[1.05, -1.7], [2.2, -.75], [5.2, 1.7], [5.2, 3.1], [1.05, 3.4]];
export const ELVA = {
  ...JET, id: 'elva', name: 'ელვა', mis: 2, flares: 3, thrust: 19.5, fill: 6.5, hp: hp(.85), muzzles: [[-1, .45, -2.6]],
  hit: [['hull', -.8, -.8, -8.1, .8, 1.1, -3.2], ['hull', -1.1, -1.1, -3.2, 1.1, .9, 3.2], ['aft', -.9, -.8, 3.2, .9, .8, 7.8], ['tail', -.12, .6, 3.9, .12, 3.7, 7.7], ['tail', -3.1, -.1, 5.3, 3.1, .1, 7.7], ['wl', -5.4, -.1, -.6, -1, .3, 3.3], ['wr', 1, -.1, -.6, 5.4, .3, 3.3]],
  at: { rails: [[-5.36, .11, 1.9], [5.36, .11, 1.9]], tip: [5.3, .1, 3.2], eng: [0, .05, 7.4], body: [0, .3, 1.6], leak: [0, -.6, 3], wing: [3.4, .1, 3], root: [1.8, .1, .8], tanks: { wl: [-1.9, .1, .8], wr: [1.9, .1, .8], tail: [0, .3, 4.6] }, torn: [0, .2, 5.4] },
  icon: { wr: [E], wl: [flip(E)], tail: [[[.95, 5.3], [3.1, 6.6], [3.1, 7.6], [.9, 7.5]], [[-.95, 5.3], [-3.1, 6.6], [-3.1, 7.6], [-.9, 7.5]]], hull: [[[0, -8.2], [.45, -6.6], [.85, -4.2], [1.02, -1.7], [1.02, 3.3], [-1.02, 3.3], [-1.02, -1.7], [-.85, -4.2], [-.45, -6.6]]], eng: [[[1.0, 3.4], [.75, 7.8], [-.75, 7.8], [-1.0, 3.4]]] },
};
export const KINDS = { merani: MERANI, elva: ELVA }, ERAS = { new: ['elva'], old: ['merani'] };
export const era = (e) => e === 'old' ? 'old' : 'new';
// a plane that this age has; anything unknown becomes the first one
export const fits = (e, k) => ERAS[era(e)].includes(k) ? k : ERAS[era(e)][0];

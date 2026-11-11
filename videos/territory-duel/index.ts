/** Episode: 1v1 territory duel — SERPENT (depth-first snake) vs GAMBLER (pure RNG). */
import { runVideo } from 'algoreel';
import { territoryVideo, ROSTER } from '../territory-war/format.ts';

runVideo(
  territoryVideo({
    id: 'territory-duel',
    teams: [ROSTER.serpent, ROSTER.gambler],
    spawnDeg: [180, 0],
    hook: {
      line1: 'SERPENT VS GAMBLER',
      line2: 'WHO WINS?',
      line1Parts: [
        { text: 'SERPENT', color: ROSTER.serpent.label },
        { text: 'VS', color: '#ffffff' },
        { text: 'GAMBLER', color: ROSTER.gambler.label },
      ],
    },
    sim: { eliminateBelow: 0.02 },
    meteor: { radius: 16, minLeaderShare: 0.55 },
    targetSeconds: 28,
    meta: () => ({
      title: 'SERPENT vs GAMBLER — who wins?',
      caption:
        'SERPENT is a depth-first search: it snakes forward and backtracks when stuck. GAMBLER picks completely random cells… and sometimes hits the jackpot. Same rules, same arena. Who are you backing?',
      hashtags: ['#algorithms', '#simulation', '#dfs', '#coding', '#satisfying', '#letsgogambling'],
      pinnedComment: 'Who should SERPENT fight next?',
    }),
  }),
);

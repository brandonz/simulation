/** Episode: 4-way territory war (FLOOD vs SERPENT vs HUNTER vs GAMBLER). */
import { runVideo } from 'algoreel';
import { territoryVideo, ROSTER } from './format.ts';

runVideo(
  territoryVideo({
    id: 'territory-war',
    teams: [ROSTER.flood, ROSTER.serpent, ROSTER.hunter, ROSTER.gambler],
    spawnDeg: [225, 315, 45, 135],
    hook: { line1: '4 ALGORITHMS · 1 ARENA', line2: 'WHO TAKES IT ALL?' },
    meta: (p) => ({
      title: '4 algorithms. 1 arena. Who takes it all?',
      caption:
        'FLOOD spreads like a BFS wave. SERPENT is a depth-first snake that backtracks when stuck. HUNTER is greedy and always charges the leader. GAMBLER grabs random cells and sometimes hits the jackpot. Who did you pick?',
      hashtags: ['#algorithms', '#simulation', '#coding', '#satisfying', '#computerscience', '#territorywar'],
      pinnedComment: `Knocked out in order: ${p.elimOrder.map((e) => ['FLOOD', 'SERPENT', 'HUNTER', 'GAMBLER'][e]).join(' → ')}.`,
    }),
  }),
);

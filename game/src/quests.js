// The Lantern Road quest chain: six linked tasks that pull you across the
// whole vale — on foot through the pines, by cart down the road, and finally
// up Frostpeak to relight the valley lantern.

import { landmarkById } from './config.js';

// Each quest: where to go (target), what to do there, and the story beats.
// kind: 'talk' (press E by the person), 'gather' (collect N ember-motes),
//       'visit' (reach the landmark), 'light' (the finale at the shrine).
export const QUESTS = [
  {
    id: 'meet-maren',
    title: 'A Word with Maren',
    kind: 'talk',
    npc: 'Maren the Miller',
    target: { x: 450, y: 2080 },
    place: 'Brindleford',
    brief: 'Find Maren the Miller by the mill square in Brindleford.',
    dialogue: [
      'Maren: Wren! There you are. The valley lantern went dark last night — first time in forty winters.',
      'Maren: Brother Fen at the Ember Shrine can relight it, but he needs ember-motes, and the shrine road is long.',
      'Maren: Take my cart by the signpost. Press F to climb in, F again to hop out. Roads are quick; fields are slow.',
    ],
    reward: 'Maren lends you her cart.',
  },
  {
    id: 'pine-motes',
    title: 'Embers in the Pines',
    kind: 'gather',
    count: 4,
    target: { x: 820, y: 980 },
    place: 'Sable Pine Forest',
    brief: 'Gather 4 ember-motes drifting in Sable Pine Forest.',
    dialogue: [
      'The motes hum faintly, warm as fresh bread. Four should do for a start.',
    ],
    reward: 'The motes settle into your satchel, glowing.',
  },
  {
    id: 'market-lantern',
    title: 'A Lantern from the Market',
    kind: 'talk',
    npc: 'Pella',
    target: { x: 1380, y: 1700 },
    place: 'Lantern Market',
    brief: 'Buy a storm-lantern from Pella at Lantern Market.',
    dialogue: [
      'Pella: A storm-lantern? For the shrine road? Say no more — well, say one coin more.',
      'Pella: There. Windproof, rainproof, mostly gull-proof. Tell Fen the market sends its regards.',
    ],
    reward: 'You gain the storm-lantern. Nights feel shorter now.',
  },
  {
    id: 'ruins-glint',
    title: 'The Glint in the Ruins',
    kind: 'visit',
    target: { x: 1960, y: 1080 },
    place: 'Ashen Ruins',
    brief: 'Search the Ashen Ruins for the road-keepers’ ember-key.',
    dialogue: [
      'Between two fallen arches, something glints: a brass ember-key, still warm after all these years.',
    ],
    reward: 'You found the ember-key.',
  },
  {
    id: 'peak-ember',
    title: 'The First Ember',
    kind: 'visit',
    target: { x: 3300, y: 360 },
    place: 'Frostpeak',
    brief: 'Climb Frostpeak and claim the First Ember at the summit flag.',
    dialogue: [
      'At the summit flag, half-buried in snow, the First Ember pulses like a slow heartbeat.',
      'The whole vale spreads below you: lake, market, forest, home. Time to light it all up.',
    ],
    reward: 'You carry the First Ember.',
  },
  {
    id: 'relight',
    title: 'Relight the Vale',
    kind: 'light',
    npc: 'Brother Fen',
    target: { x: 3030, y: 820 },
    place: 'Ember Shrine',
    brief: 'Bring the embers to Brother Fen at the Ember Shrine.',
    dialogue: [
      'Brother Fen: Motes, a lantern, the key, and the First Ember. You walked the whole vale for us, Wren.',
      'Brother Fen: Stand back now… and look up.',
    ],
    reward: 'The valley lantern burns again.',
  },
];

export function questTarget(quest) {
  return quest.target;
}

// How far along the chain the player is, for HUD and the map.
export function questSummary(state) {
  if (state.questIndex >= QUESTS.length) return 'The vale lantern burns bright.';
  const q = QUESTS[state.questIndex];
  if (q.kind === 'gather') {
    return `${q.brief} (${Math.min(state.motesHeld, q.count)}/${q.count})`;
  }
  return q.brief;
}

export function currentQuest(state) {
  return state.questIndex < QUESTS.length ? QUESTS[state.questIndex] : null;
}

// Called every frame; returns an event string when something completes.
export function updateQuests(state, dt) {
  const q = currentQuest(state);
  if (!q) return null;
  const dx = state.player.x - q.target.x;
  const dy = state.player.y - q.target.y;
  const near = Math.hypot(dx, dy) < 78;

  if (q.kind === 'gather' && state.motesHeld >= q.count) {
    return completeQuest(state, q);
  }
  if (q.kind === 'visit' && near) {
    return completeQuest(state, q);
  }
  // 'talk' and 'light' complete through dialogue (see main.js interact()).
  return null;
}

export function completeQuest(state, quest) {
  state.questIndex += 1;
  state.score += 250;
  state.toast = `Quest complete: ${quest.title} — ${quest.reward}`;
  state.toastT = 5;
  state.dialogue = { lines: quest.dialogue, index: 0 };
  if (quest.id === 'market-lantern') state.inventory.lantern = true;
  if (quest.id === 'ruins-glint') state.inventory.emberKey = true;
  if (quest.id === 'peak-ember') state.inventory.firstEmber = true;
  if (quest.id === 'relight') {
    state.lanternLit = true;
    state.won = true;
    state.score += 1000;
  }
  return quest.id;
}

// Landmarks the player has come close enough to "discover" (map labels).
export function updateDiscovery(state) {
  for (const lm of state.landmarks) {
    if (state.discovered.has(lm.id)) continue;
    if (Math.hypot(state.player.x - lm.x, state.player.y - lm.y) < 330) {
      state.discovered.add(lm.id);
      state.score += 40;
      state.toast = `Discovered: ${lm.name}`;
      state.toastT = 3.2;
    }
  }
}

export function placeName(id) {
  const lm = landmarkById(id);
  return lm ? lm.name : id;
}

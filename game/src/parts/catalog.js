// The toolbar's catalog: every tool the player can pick, what it costs, its hotkey and which
// shelf it sits on. Build tools edit the blueprint before a run; spawn tools also drop things into
// a running world; utility tools erase, grab and detonate.

export const SHELF_BUILD = 'build';
export const SHELF_SPAWN = 'spawn';
export const SHELF_UTILITY = 'utility';

export const TOOLS = [
  { id: 'wood', shelf: SHELF_BUILD, label: 'Timber', key: '1', place: 'link', material: 'wood', blurb: 'Cheap beam. Snaps past its load.' },
  { id: 'steel', shelf: SHELF_BUILD, label: 'Steel', key: '2', place: 'link', material: 'steel', blurb: 'Strong, heavy and dear.' },
  { id: 'road', shelf: SHELF_BUILD, label: 'Road', key: '3', place: 'link', material: 'road', blurb: 'Deck that wheels can drive on.' },
  { id: 'rope', shelf: SHELF_BUILD, label: 'Rope', key: '4', place: 'link', material: 'rope', blurb: 'Pulls, never pushes.' },
  { id: 'spring', shelf: SHELF_BUILD, label: 'Spring', key: '5', place: 'link', material: 'spring', blurb: 'Soft link: suspension, catapults.' },
  { id: 'wheel', shelf: SHELF_BUILD, label: 'Wheel', key: '6', place: 'joint', cost: 60, blurb: 'Free wheel on a joint.' },
  { id: 'motor', shelf: SHELF_BUILD, label: 'Motor', key: '7', place: 'joint', cost: 140, blurb: 'Driven wheel. A/D or arrows.' },
  { id: 'balloon', shelf: SHELF_BUILD, label: 'Balloon', key: '8', place: 'joint', cost: 45, blurb: 'Lifts about 3 crates of weight.' },
  { id: 'thruster', shelf: SHELF_BUILD, label: 'Thruster', key: '9', place: 'link', cost: 120, blurb: 'Drag nozzle to nose. Fires on W.' },
  { id: 'piston', shelf: SHELF_BUILD, label: 'Piston', key: '0', place: 'link', material: 'piston', blurb: 'Ram that shoots out to 1.7x on H, and back.' },
  { id: 'crate', shelf: SHELF_SPAWN, label: 'Crate', key: 'Q', place: 'loose', cost: 15, blurb: 'Light wooden crate.' },
  { id: 'stone', shelf: SHELF_SPAWN, label: 'Stone', key: 'E', place: 'loose', cost: 25, blurb: 'Heavy dressed block.' },
  { id: 'boulder', shelf: SHELF_SPAWN, label: 'Boulder', key: 'B', place: 'loose', cost: 40, blurb: 'Rolls and crushes.' },
  { id: 'bomb', shelf: SHELF_SPAWN, label: 'Bomb', key: 'F', place: 'loose', cost: 50, blurb: 'Lit fuse: 2.4 seconds.' },
  { id: 'tnt', shelf: SHELF_SPAWN, label: 'TNT', key: 'T', place: 'loose', cost: 80, blurb: 'Blows on X, or in a chain.' },
  { id: 'grab', shelf: SHELF_UTILITY, label: 'Grab', key: 'G', place: 'grab', cost: 0, blurb: 'Drag anything while it runs.' },
  { id: 'erase', shelf: SHELF_UTILITY, label: 'Erase', key: 'Del', place: 'erase', cost: 0, blurb: 'Remove a part (refunds it).' },
];

/** The tool with this id. */
export function toolById(id) {
  return TOOLS.find((tool) => tool.id === id) ?? null;
}

/** What one placed copy of a non-link tool costs. */
export function toolCost(id) {
  return toolById(id)?.cost ?? 0;
}

// The build and spawn toolbar: one button per tool, grouped on shelves, each with an icon drawn by
// the same art code as the part itself, its price and hotkey. Tools a contract does not allow are
// shown locked.

import { SHELF_BUILD, SHELF_SPAWN, SHELF_UTILITY, TOOLS } from '../parts/catalog.js';
import { MATERIALS } from '../parts/materials.js';
import { drawToolIcon } from '../render/partsArt.js';

const SHELF_NAMES = { [SHELF_BUILD]: 'Build', [SHELF_SPAWN]: 'Spawn', [SHELF_UTILITY]: 'Hand' };

/** Fill `container` with the toolbar; `onPick(toolId)` is called when a tool is chosen. */
export function buildToolbar(container, onPick) {
  container.textContent = '';
  const buttons = new Map();
  for (const shelf of [SHELF_BUILD, SHELF_SPAWN, SHELF_UTILITY]) {
    const group = document.createElement('div');
    group.className = 'shelf';
    const label = document.createElement('div');
    label.className = 'shelf-label';
    label.textContent = SHELF_NAMES[shelf];
    const row = document.createElement('div');
    row.className = 'shelf-tools';
    group.append(label, row);
    for (const tool of TOOLS.filter((t) => t.shelf === shelf)) {
      const button = document.createElement('button');
      button.className = 'tool';
      button.type = 'button';
      button.title = `${tool.label} (${tool.key}): ${tool.blurb}`;
      const icon = document.createElement('canvas');
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      icon.width = 34 * dpr;
      icon.height = 34 * dpr;
      const ctx = icon.getContext('2d');
      ctx.scale(dpr, dpr);
      drawToolIcon(ctx, tool.id, 34);
      const name = document.createElement('span');
      name.className = 'tool-name';
      name.textContent = tool.label;
      const cost = document.createElement('span');
      cost.className = 'tool-cost';
      cost.textContent = tool.material ? `$${MATERIALS[tool.material].costPerPx.toFixed(2)}/px` : tool.cost ? `$${tool.cost}` : 'free';
      const key = document.createElement('span');
      key.className = 'tool-key';
      key.textContent = tool.key;
      button.append(icon, name, cost, key);
      button.addEventListener('click', () => {
        if (!button.classList.contains('locked')) onPick(tool.id);
      });
      row.append(button);
      buttons.set(tool.id, button);
    }
    container.append(group);
  }
  return { buttons };
}

/** Mark the tools a contract allows, and the selected one. */
export function updateToolbar(toolbar, allowed, active) {
  for (const [id, button] of toolbar.buttons) {
    button.classList.toggle('locked', !allowed.includes(id));
    button.classList.toggle('active', id === active);
  }
}

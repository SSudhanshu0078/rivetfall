// The contract board, in the order it is offered: four paid jobs and the Free Yard.
import { gorge } from './gorge.js';
import { skyFreight } from './skyFreight.js';
import { demolition } from './demolition.js';
import { rally } from './rally.js';
import { freeYard } from './freeYard.js';

export const CONTRACTS = [gorge, skyFreight, demolition, rally, freeYard];

/** The contract with this id (the first one when unknown). */
export function contractById(id) {
  return CONTRACTS.find((contract) => contract.id === id) ?? CONTRACTS[0];
}

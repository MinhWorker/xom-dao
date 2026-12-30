/** What an upgrade does at a rank, in words. */
import { NODES, type NodeId } from '../server/game/content.js';
import { grown, roomAt } from '../server/game/power.js';
import { amount, decimal, percent } from './format.js';

export function rankWords(id: NodeId, rank: number): string {
  const { by, room } = NODES[id];
  if (room) return String(roomAt(id, rank));
  if (!by) return rank ? 'Đã mở' : 'Chưa mở';
  if (by.as === 'times') {
    const x = grown(by.each, rank);
    return `×${x < 100 ? decimal(x) : amount(x)}`;
  }
  const sum = by.each * rank;
  if (by.as === 'percent') return `+${percent(sum)}`;
  return `+${decimal(sum, 1)}${by.as === 'seconds' ? ' giây' : ''}`;
}

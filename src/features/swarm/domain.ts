import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
export type SwarmNode = Database['public']['Tables']['swarm_nodes']['Row'];
export type SwarmCommand = Database['public']['Tables']['swarm_commands']['Row'];
export const enrollmentSchema = z.object({ name: z.string().trim().min(1).max(64), region: z.string().trim().min(1).max(64) });
export const commandSchema = z.object({ nodeIds: z.array(z.string().uuid()).min(1).max(100), command: z.string().trim().min(1).max(8000) });
export const heartbeatSchema = z.object({ hostname: z.string().max(128), cpu: z.number().min(0).max(100).nullable(), memory: z.number().min(0).max(100).nullable() });
export const resultSchema = z.object({ commandId: z.string().uuid(), output: z.string().max(64000), exitCode: z.number().int() });
export function nodeStatus(node: Pick<SwarmNode, 'revoked' | 'last_seen'>, now = Date.now()) {
  if (node.revoked) return 'revoked';
  if (!node.last_seen) return 'pending';
  return now - Date.parse(node.last_seen) < 45000 ? 'online' : 'offline';
}
export function canDispatch(nodes: SwarmNode[], ids: string[]) {
  return ids.length > 0 && new Set(ids).size === ids.length && ids.every(id => nodes.some(n => n.id === id && !n.revoked));
}
export function pageHead(title: string, description: string) {
  return { meta: [{title: `${title} · User101's Swarm Controller`}, {name:'description', content:description}, {property:'og:title', content:`${title} · User101's Swarm Controller`}, {property:'og:description',content:description}, {property:'og:type',content:'website'}, {name:'twitter:card',content:'summary_large_image'}] };
}
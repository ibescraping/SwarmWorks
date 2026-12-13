import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { enrollmentSchema, commandSchema, canDispatch } from './domain';

export const enrollNode = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => enrollmentSchema.parse(input)).handler(async ({data, context}) => {
  const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
  const {hashToken} = await import('./security.server');
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,'0')).join('');
  const {data: node,error} = await supabaseAdmin.from('swarm_nodes').insert({name:data.name,region:data.region,owner_id:context.userId}).select().single();
  if (error || !node) throw new Error('Node registration failed.');
  const {error: tokenError} = await supabaseAdmin.from('swarm_node_credentials').insert({node_id:node.id,token_hash:await hashToken(token)});
  if (tokenError) { await supabaseAdmin.from('swarm_nodes').delete().eq('id',node.id); throw new Error('Credential creation failed.'); }
  return {node, token};
});
export const dispatchCommand = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => commandSchema.parse(input)).handler(async ({data,context}) => {
  const {data:nodes,error} = await context.supabase.from('swarm_nodes').select('*').in('id',data.nodeIds);
  if (error || !canDispatch(nodes ?? [],data.nodeIds)) throw new Error('One or more nodes are unavailable or not yours.');
  const {error: writeError} = await context.supabase.from('swarm_commands').insert(data.nodeIds.map(node_id => ({node_id,command:data.command,owner_id:context.userId})));
  if (writeError) throw new Error('Command could not be queued.');
  return {count:data.nodeIds.length};
});
export const revokeNode = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown) => z.object({id:z.string().uuid()}).parse(input)).handler(async ({data,context}) => {
  const {data:node} = await context.supabase.from('swarm_nodes').select('id').eq('id',data.id).single();
  if (!node) throw new Error('Node not found.');
  const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
  const {error} = await supabaseAdmin.from('swarm_nodes').update({revoked:true}).eq('id',node.id).eq('owner_id',context.userId);
  if(error) throw new Error('Could not revoke node.');
  await supabaseAdmin.from('swarm_node_credentials').delete().eq('node_id',node.id);
  await supabaseAdmin.from('swarm_commands').update({status:'failed', output:'Node revoked before delivery.',completed_at:new Date().toISOString()}).eq('node_id',node.id).eq('status','queued');
  return {ok:true};
});
export const draftCommand = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown) => z.object({prompt:z.string().trim().min(1).max(3000)}).parse(input)).handler(async ({data}) => {
  const {streamResponse, GatewayError} = await import('@lovable.dev/ai-gateway');
  let text = '';
  try {
    const stream = await streamResponse({model:'openai/gpt-6-astra', input:[{role:'system',content:'You draft a single POSIX shell command for an operator managing their own swarm containers. Return only the command, no markdown. Prefer read-only diagnostics unless explicitly asked for changes. Never claim execution, provisioning or access. No autonomous replication or evading platform limits. If the task is unclear or unsafe, output a shell comment explaining why instead of an executable command.'},{role:'user',content:data.prompt}]});
    let completed = false;
    for await (const event of stream) {
      if(event.type === 'response.output_text.delta') text += event.delta;
      if(event.type === 'response.refusal.delta') text += event.delta;
      if(event.type === 'response.completed') completed = true;
      if(event.type === 'response.incomplete') throw new Error('The planner did not complete.');
    }
    if (!completed || !text.trim()) return {text, error:'The planner did not finish. Review any partial draft before trying again.'};
    return {text,error:null};
  } catch(error) {
    if(error instanceof GatewayError) {
      console.error('AI planner error', {code:error.code, ids:error.ids, recovery:error.recovery});
      return {text,error:error.httpStatus === 402 ? 'AI credits are unavailable. Add workspace credits to continue.' : 'The AI planner is unavailable. Your input and any partial draft have been kept.'};
    }
    console.error('Planner failure',error);
    return {text,error:'The planner did not complete. Your input has been kept.'};
  }
});
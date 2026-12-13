import {createFileRoute} from '@tanstack/react-router';
import {heartbeatSchema,resultSchema} from '@/features/swarm/domain';
export const Route = createFileRoute('/api/public/node')({server:{handlers:{POST:async ({request}) => {
  const {authenticateNode} = await import('@/features/swarm/security.server');
  const node = await authenticateNode(request);
  if (!node) return Response.json({error:'Unauthorized'},{status:401});
  if (Number(request.headers.get('content-length') ?? 0) > 70000) return Response.json({error:'Payload too large'},{status:413});
  let body:unknown;
  try { const raw=await request.text(); if(raw.length > 70000) return Response.json({error:'Payload too large'},{status:413}); body=JSON.parse(raw); } catch { return Response.json({error:'Invalid JSON'},{status:400}); }
  const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
  const result = resultSchema.safeParse(body);
  if (result.success) {
    const {data,error} = await supabaseAdmin.from('swarm_commands').update({status:result.data.exitCode === 0?'completed':'failed',output:result.data.output,exit_code:result.data.exitCode,completed_at:new Date().toISOString()}).eq('id',result.data.commandId).eq('node_id',node.id).eq('status','dispatched').select('id').maybeSingle();
    if (error) return Response.json({error:'Result could not be saved'},{status:500});
    return Response.json({ok:!!data},{status:data?200:409});
  }
  const heartbeat = heartbeatSchema.safeParse(body);
  if(!heartbeat.success) return Response.json({error:'Invalid heartbeat or command result'},{status:400});
  const {error} = await supabaseAdmin.from('swarm_nodes').update({last_seen:new Date().toISOString(),hostname:heartbeat.data.hostname,cpu_percent:heartbeat.data.cpu,memory_percent:heartbeat.data.memory}).eq('id',node.id).eq('revoked',false);
  if(error) return Response.json({error:'Heartbeat could not be saved'},{status:500});
  const {data:commands,error:claimError} = await supabaseAdmin.rpc('claim_swarm_commands',{target_node:node.id});
  if(claimError) return Response.json({error:'Command delivery unavailable'},{status:500});
  return Response.json({commands:commands.map(({id,command})=>({id,command}))},{headers:{'Cache-Control':'no-store'}});
}}}});
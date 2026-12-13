export async function hashToken(token: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function authenticateNode(request: Request) {
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ') || auth.length > 200) return null;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: credential } = await supabaseAdmin.from('swarm_node_credentials').select('node_id').eq('token_hash', await hashToken(auth.slice(7))).maybeSingle();
  if (!credential) return null;
  const { data: node } = await supabaseAdmin.from('swarm_nodes').select('*').eq('id', credential.node_id).eq('revoked',false).maybeSingle();
  return node;
}
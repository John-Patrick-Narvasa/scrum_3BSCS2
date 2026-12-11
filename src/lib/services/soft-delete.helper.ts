import { SupabaseClient } from '@supabase/supabase-js'

type RpcResult = { error: { message: string; code?: string } | null }

/**
 * Calls the `soft_delete_record` SECURITY DEFINER RPC (migration 023) without
 * requiring regenerated `database.types.ts` for deployments where types lag.
 * Returns `{ handled: true }` on success or `{ handled: false }` if the RPC
 * is not yet deployed so callers can fall back to direct table UPDATE.
 */
export async function trySoftDeleteRpc(
  supabase: SupabaseClient,
  params: { p_entity: string; p_key1: string; p_key2?: string; p_key3?: string }
): Promise<{ handled: boolean }> {
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>
  ) => Promise<RpcResult>

  const { error } = await rpc('soft_delete_record', params)
  if (!error) return { handled: true }

  if (error.message.includes('soft_delete_record') || error.code === '42883') {
    return { handled: false }
  }

  throw new Error(error.message)
}

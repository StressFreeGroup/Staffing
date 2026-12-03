import { createClient } from '@supabase/supabase-js'

const SB_URL = 'https://jutedzwwfzqksapreqfb.supabase.co'
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1dGVkend3Znpxa3NhcHJlcWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA2NTAsImV4cCI6MjExMTY3NjY1MH0.0c9735D4r__Sa_90-T3EdKh7ePSEE7Hy0m0YjaEHfBA'

export const supabase = createClient(SB_URL, SB_KEY)

/** Fetch talent counts grouped by market_id */
export async function fetchMarketCounts() {
  const { data, error } = await supabase.rpc('get_market_counts').select()
  if (error) {
    // Fallback: manual aggregation if RPC doesn't exist yet
    const { data: talent, error: e2 } = await supabase
      .from('talent')
      .select('market_id')
      .not('market_id', 'is', null)
    if (e2) return {}
    const counts = {}
    for (const t of talent) {
      counts[t.market_id] = (counts[t.market_id] || 0) + 1
    }
    return counts
  }
  return Object.fromEntries((data || []).map(r => [r.market_id, r.count]))
}

/** Fetch all markets with talent counts */
export async function fetchMarkets() {
  const { data: markets, error } = await supabase
    .from('markets')
    .select('*')
    .order('name')
  if (error) return []
  return markets || []
}

/** Fetch aggregate stats */
export async function fetchTalentStats() {
  const { count: total } = await supabase.from('talent').select('*', { count: 'exact', head: true })
  const { count: withEmail } = await supabase.from('talent').select('*', { count: 'exact', head: true }).not('email', 'is', null)
  const { count: withPhone } = await supabase.from('talent').select('*', { count: 'exact', head: true }).not('phone', 'is', null)
  const { count: withMarket } = await supabase.from('talent').select('*', { count: 'exact', head: true }).not('market_id', 'is', null)
  const { data: markets } = await supabase.from('markets').select('id')
  return {
    total: total || 0,
    withEmail: withEmail || 0,
    withPhone: withPhone || 0,
    withMarket: withMarket || 0,
    marketCount: markets?.length || 0,
  }
}

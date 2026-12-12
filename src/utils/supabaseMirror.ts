export function mirrorToSupabase(
  table: string,
  record: Record<string, any>,
  action: 'upsert' | 'delete' = 'upsert'
): void {
  try {
    void fetch('/api/supabase/mirror', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table, action, record })
    }).catch(() => {});
  } catch {
    // Non-blocking mirror: never interrupt primary database save
  }
}

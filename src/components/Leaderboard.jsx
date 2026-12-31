import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const CACHE_KEY = 'ascend_leaderboard_cache'

function xpToLevel(totalXp) {
  return Math.floor((Number(totalXp) || 0) / 100) + 1
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export default function Leaderboard({ currentUserId, isOnline = true }) {
  const [rows, setRows] = useState(() => readCache())
  const [metric, setMetric] = useState('total_xp')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadLeaderboard() {
      if (!isOnline) {
        setLoading(false)
        return
      }

      const { data, error: fetchError } = await supabase
        .from('profiles')
        .select('id, alias, role, total_xp, consistency_pct, current_streak')
        .neq('role', 'admin')
        .order(metric, { ascending: false })

      if (!active) return
      if (fetchError) {
        setError(fetchError.message)
      } else {
        setError('')
        const nextRows = data ?? []
        setRows(nextRows)
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(nextRows))
        } catch {
          // ignore storage quota errors
        }
      }
      setLoading(false)
    }

    loadLeaderboard()
    return () => {
      active = false
    }
  }, [metric, isOnline])

  const sortedRows = [...rows].sort(
    (a, b) => (Number(b[metric]) || 0) - (Number(a[metric]) || 0)
  )

  const maxMetric =
    metric === 'total_xp'
      ? Math.max(100, ...sortedRows.map((r) => Number(r.total_xp) || 0))
      : 100

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-brand text-lg tracking-wider">LEADERBOARD</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Shared XP &amp; consistency — no private notes or personal details.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl p-1 text-xs"
          style={{ backgroundColor: 'var(--bg-muted)' }}
        >
          <button
            type="button"
            onClick={() => setMetric('total_xp')}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              metric === 'total_xp' ? 'shadow' : 'opacity-70'
            }`}
            style={
              metric === 'total_xp'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            Total XP
          </button>
          <button
            type="button"
            onClick={() => setMetric('consistency_pct')}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              metric === 'consistency_pct' ? 'shadow' : 'opacity-70'
            }`}
            style={
              metric === 'consistency_pct'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            Consistency %
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {loading && sortedRows.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-center text-sm"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          Loading rankings...
        </div>
      ) : sortedRows.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-center text-sm"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          No climbers yet.
        </div>
      ) : (
        <div className="space-y-3">
          {sortedRows.map((row, idx) => {
            const value =
              metric === 'total_xp'
                ? Number(row.total_xp) || 0
                : Number(row.consistency_pct) || 0
            const pct = Math.min(100, Math.round((value / maxMetric) * 100))
            const isMe = row.id === currentUserId

            return (
              <div
                key={row.id}
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: isMe ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-semibold"
                      style={{ backgroundColor: 'var(--bg-muted)' }}
                    >
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">
                        {row.alias} {isMe && <span className="text-xs opacity-70">(you)</span>}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        LVL {xpToLevel(row.total_xp)} • {row.current_streak ?? 0}d streak
                      </p>
                    </div>
                  </div>
                  <p className="text-sm font-semibold">
                    {metric === 'total_xp' ? `${value} XP` : `${value}%`}
                  </p>
                </div>

                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-muted)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

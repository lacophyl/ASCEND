import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const CATEGORIES = ['Health', 'Finance', 'Skill', 'Personal', 'Discipline','Social',
  'Creative', 'Career',]
const EFFORT_TIERS = [
  { id: 'quick', label: 'Quick', xp: 25 },
  { id: 'standard', label: 'Standard', xp: 50 },
  { id: 'deep', label: 'Deep', xp: 75 },
]
const DAILY_XP_CAP = 200
const QUEUE_KEY = 'ascend_offline_quests'

function getLocalDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function readQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeQueue(items) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items))
  } catch {
    // ignore storage quota errors
  }
}

export default function MyProgress({ userId, onXpEarned, isOnline = true }) {
  const [quests, setQuests] = useState([])
  const [queuedQuests, setQueuedQuests] = useState(() => readQueue())
  const [checkedIds, setCheckedIds] = useState(new Set())
  const [todayXp, setTodayXp] = useState(0)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Skill')
  const [effort, setEffort] = useState('standard')
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  const today = getLocalDateString()

  useEffect(() => {
    let active = true

    async function syncOfflineQueue() {
      if (!isOnline) return
      const pending = readQueue().filter((item) => item.user_id === userId)
      if (pending.length === 0) return

      const payload = pending.map((item) => {
        const rest = { ...item }
        delete rest.temp_id
        return rest
      })

      const { error: insertError } = await supabase.from('quests').insert(payload)
      if (!active || insertError) return

      const remaining = readQueue().filter((item) => item.user_id !== userId)
      writeQueue(remaining)
      setQueuedQuests(remaining)
      setRefreshTick((t) => t + 1)
    }

    syncOfflineQueue()
    return () => {
      active = false
    }
  }, [isOnline, userId])

  useEffect(() => {
    let active = true

    async function loadData() {
      if (!isOnline) {
        setLoading(false)
        return
      }

      const [questsRes, checkinsRes] = await Promise.all([
        supabase
          .from('quests')
          .select('id, title, category, xp_value, frequency, is_active')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('created_at', { ascending: true }),
        supabase
          .from('checkins')
          .select('quest_id, xp_earned')
          .eq('user_id', userId)
          .eq('checkin_date', today),
      ])

      if (!active) return

      if (questsRes.error) {
        setError(questsRes.error.message)
      } else {
        setQuests(questsRes.data ?? [])
      }

      if (checkinsRes.error) {
        setError(checkinsRes.error.message)
      } else {
        const list = checkinsRes.data ?? []
        setCheckedIds(new Set(list.map((c) => c.quest_id)))
        setTodayXp(list.reduce((sum, c) => sum + (Number(c.xp_earned) || 0), 0))
      }

      setLoading(false)
    }

    loadData()
    return () => {
      active = false
    }
  }, [userId, today, refreshTick, isOnline])

  async function handleAddQuest(e) {
    e.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return

    const selectedTier = EFFORT_TIERS.find((t) => t.id === effort) || EFFORT_TIERS[1]
    setError('')

    const newQuest = {
      user_id: userId,
      title: cleanTitle,
      category,
      xp_value: selectedTier.xp,
      frequency: 'daily',
      is_active: true,
    }

    if (!isOnline) {
      const nextQueue = [
        ...readQueue(),
        { ...newQuest, temp_id: `offline-${Date.now()}` },
      ]
      writeQueue(nextQueue)
      setQueuedQuests(nextQueue)
      setTitle('')
      setEffort('standard')
      return
    }

    const { error: insertError } = await supabase.from('quests').insert(newQuest)

    if (insertError) {
      setError(insertError.message)
      return
    }

    setTitle('')
    setEffort('standard')
    setRefreshTick((t) => t + 1)
  }

  async function handleCheckIn(quest) {
    if (!isOnline) {
      setError('Reconnect to log check-ins.')
      return
    }
    if (checkedIds.has(quest.id)) return
    const reward = Number(quest.xp_value) || 0
    if (todayXp + reward > DAILY_XP_CAP) {
      setError(`Daily cap reached (${DAILY_XP_CAP} XP/day). Come back tomorrow!`)
      return
    }

    setBusyId(quest.id)
    setError('')

    const { error: checkinError } = await supabase.from('checkins').insert({
      user_id: userId,
      quest_id: quest.id,
      checkin_date: today,
      xp_earned: reward,
    })

    if (checkinError) {
      setError(checkinError.message)
    } else {
      setCheckedIds((prev) => new Set(prev).add(quest.id))
      setTodayXp((prev) => prev + reward)
      onXpEarned?.(reward)
    }

    setBusyId(null)
  }

  async function handleArchive(questId) {
    if (!isOnline) {
      setError('Reconnect to archive quests.')
      return
    }
    setError('')
    const { error: updateError } = await supabase
      .from('quests')
      .update({ is_active: false })
      .eq('id', questId)
      .eq('user_id', userId)

    if (updateError) {
      setError(updateError.message)
      return
    }
    setRefreshTick((t) => t + 1)
  }

  const myQueued = queuedQuests.filter((q) => q.user_id === userId)
  const capPct = Math.min(100, Math.round((todayXp / DAILY_XP_CAP) * 100))

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-brand text-lg tracking-wider">MY PROGRESS</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Private quests &amp; daily check-ins for {today}.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold">
            {todayXp} / {DAILY_XP_CAP} XP today
          </p>
          <div
            className="mt-1 h-1.5 w-32 overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-muted)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${capPct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      </div>

      <form
        onSubmit={handleAddQuest}
        className="space-y-3 rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New quest (e.g., Deep work 60m)"
            className="flex-1 rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-muted)',
              borderColor: 'var(--border-subtle)',
            }}
          />
          <button
            type="submit"
            className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition sm:shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isOnline ? 'Add Quest' : 'Queue Offline'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`w-full rounded-xl px-3 py-2 text-xs font-medium transition ${
                category === cat ? 'text-white' : 'opacity-70 hover:opacity-100'
              }`}
              style={{
                backgroundColor:
                  category === cat ? 'var(--accent)' : 'var(--bg-muted)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div
          className="grid w-full grid-cols-3 gap-1 rounded-xl p-1 text-xs"
          style={{ backgroundColor: 'var(--bg-muted)' }}
        >
          {EFFORT_TIERS.map((tier) => (
            <button
              key={tier.id}
              type="button"
              onClick={() => setEffort(tier.id)}
              className={`w-full rounded-lg py-2 font-medium transition ${
                effort === tier.id ? 'shadow' : 'opacity-70 hover:opacity-100'
              }`}
              style={
                effort === tier.id
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                  : undefined
              }
            >
              {tier.label} · {tier.xp}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {myQueued.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
            Waiting to sync ({myQueued.length})
          </p>
          {myQueued.map((q) => (
            <div
              key={q.temp_id}
              className="flex items-center justify-between text-xs text-amber-100"
            >
              <span className="truncate">{q.title}</span>
              <span className="shrink-0 opacity-80">
                {q.category} · +{q.xp_value} XP
              </span>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div
          className="rounded-2xl border p-6 text-center text-sm"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          Loading your quests...
        </div>
      ) : quests.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-center text-sm"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          No active quests yet. Add your first one above.
        </div>
      ) : (
        <div className="space-y-3">
          {quests.map((quest) => {
            const done = checkedIds.has(quest.id)
            return (
              <div
                key={quest.id}
                className="flex items-center justify-between gap-3 rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="min-w-0">
                  <p
                    className={`truncate text-sm font-medium ${
                      done ? 'line-through opacity-60' : ''
                    }`}
                  >
                    {quest.title}
                  </p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {quest.category || 'Personal'} • +{quest.xp_value} XP
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleArchive(quest.id)}
                    className="rounded-xl px-2.5 py-2 text-[11px] opacity-60 transition hover:opacity-100"
                    style={{ backgroundColor: 'var(--bg-muted)' }}
                    title="Archive quest"
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    disabled={done || busyId === quest.id}
                    onClick={() => handleCheckIn(quest)}
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                    style={
                      done
                        ? {
                            backgroundColor: 'var(--bg-muted)',
                            color: 'var(--text-muted)',
                          }
                        : {
                            backgroundColor: 'var(--accent)',
                            color: '#ffffff',
                          }
                    }
                  >
                    {done ? 'Done' : busyId === quest.id ? 'Saving...' : 'Check In'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

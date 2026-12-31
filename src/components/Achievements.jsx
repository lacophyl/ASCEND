import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const BADGE_DEFS = [
  {
    key: 'first_step',
    title: 'First Step',
    desc: 'Earn your first XP on a quest.',
    check: (p) => (Number(p?.total_xp) || 0) >= 1,
  },
  {
    key: 'level_2',
    title: 'Rising Spark',
    desc: 'Reach Level 2 (100+ XP).',
    check: (p) => (Number(p?.total_xp) || 0) >= 100,
  },
  {
    key: 'streak_3',
    title: 'Three-Day Spark',
    desc: 'Maintain a 3-day check-in streak.',
    check: (p) => (Number(p?.current_streak) || 0) >= 3,
  },
  {
    key: 'xp_250',
    title: 'Quarter Grand',
    desc: 'Reach 250 total XP.',
    check: (p) => (Number(p?.total_xp) || 0) >= 250,
  },
  {
    key: 'level_5',
    title: 'Momentum',
    desc: 'Reach Level 5 (400+ XP).',
    check: (p) => (Number(p?.total_xp) || 0) >= 400,
  },
  {
    key: 'xp_500',
    title: 'Ascendant',
    desc: 'Reach 500 total XP.',
    check: (p) => (Number(p?.total_xp) || 0) >= 500,
  },
  {
    key: 'streak_7',
    title: 'Iron Week',
    desc: 'Hold a 7-day check-in streak.',
    check: (p) => (Number(p?.current_streak) || 0) >= 7,
  },
  {
    key: 'level_10',
    title: 'Vanguard',
    desc: 'Reach Level 10 (900+ XP).',
    check: (p) => (Number(p?.total_xp) || 0) >= 900,
  },
  {
    key: 'xp_1000',
    title: 'Kilopoint',
    desc: 'Break through 1,000 total XP.',
    check: (p) => (Number(p?.total_xp) || 0) >= 1000,
  },
  {
    key: 'streak_14',
    title: 'Fortnight Force',
    desc: 'Hold a 14-day check-in streak.',
    check: (p) => (Number(p?.current_streak) || 0) >= 14,
  },
  {
    key: 'streak_21',
    title: 'Habit Forged',
    desc: 'Hold a 21-day check-in streak.',
    check: (p) => (Number(p?.current_streak) || 0) >= 21,
  },
  {
    key: 'streak_30',
    title: 'Monthly Titan',
    desc: 'Hold a 30-day check-in streak.',
    check: (p) => (Number(p?.current_streak) || 0) >= 30,
  },
  {
    key: 'consistency_80',
    title: 'Locked In',
    desc: 'Reach 80% consistency.',
    check: (p) => (Number(p?.consistency_pct) || 0) >= 80,
  },
  {
    key: 'consistency_95',
    title: 'Unshakeable',
    desc: 'Reach 95% consistency.',
    check: (p) => (Number(p?.consistency_pct) || 0) >= 95,
  },
  {
    key: 'xp_2500',
    title: 'Apex Climber',
    desc: 'Reach 2,500 total XP.',
    check: (p) => (Number(p?.total_xp) || 0) >= 2500,
  },
]

function BadgeSvg({ badgeKey, unlocked }) {
  const stroke = unlocked ? '#ffffff' : 'currentColor'

  switch (badgeKey) {
    case 'first_step':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M12 3l2.6 5.3L20.5 9l-4.2 4.1 1 5.9L12 16.2 6.7 19l1-5.9L3.5 9l5.9-.7L12 3z" />
        </svg>
      )
    case 'level_2':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M12 19V5" />
          <path d="M7 10l5-5 5 5" />
        </svg>
      )
    case 'streak_3':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M12 3c2.5 3.4 5 5.6 5 9.5a5 5 0 0 1-10 0c0-2.1 1-3.8 2.3-5.2.1 1.6.9 2.5 1.8 2.5.6 0 .9-.7.9-1.8V5z" />
        </svg>
      )
    case 'xp_250':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M4 17l6-6 4 4 6-7" />
          <path d="M16 8h4v4" />
        </svg>
      )
    case 'level_5':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
        </svg>
      )
    case 'xp_500':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <circle cx="12" cy="9" r="5" />
          <path d="M8.5 13.5L7 21l5-2.5L17 21l-1.5-7.5" />
        </svg>
      )
    case 'streak_7':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M12 3l7 3v6c0 4.8-3 8.1-7 9.5-4-1.4-7-4.7-7-9.5V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      )
    case 'level_10':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M4 18l4-10 4 5 4-5 4 10H4z" />
          <path d="M4 20h16" />
        </svg>
      )
    case 'xp_1000':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M12 2l8 7-8 13-8-13 8-7z" />
          <path d="M4 9h16" />
        </svg>
      )
    case 'streak_14':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
          <path d="M9 15l2 2 4-4" />
        </svg>
      )
    case 'streak_21':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M14.5 5.5l4 4L9 19H5v-4l9.5-9.5z" />
          <path d="M12.5 7.5l4 4" />
        </svg>
      )
    case 'streak_30':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
          <path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3" />
          <path d="M12 13v5M9 20h6" />
        </svg>
      )
    case 'consistency_80':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="1" fill={stroke} />
        </svg>
      )
    case 'consistency_95':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M12 3a9 9 0 1 0 9 9" />
          <path d="M12 7v5l3 3" />
          <path d="M16 3l2 2 4-4" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.8">
          <path d="M3 19l6-11 4 6 3-4 5 9H3z" />
          <path d="M12 3l1.2 2.4L16 6l-2 1.8.5 2.7L12 9.2 9.5 10.5l.5-2.7L8 6l2.8-.6L12 3z" />
        </svg>
      )
  }
}

export default function Achievements({ userId, profile, isOnline = true }) {
  const [unlockedMap, setUnlockedMap] = useState({})
  const [recentUnlock, setRecentUnlock] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function syncAndLoad() {
      if (!isOnline || !userId) {
        setLoading(false)
        return
      }

      const { data, error: fetchError } = await supabase
        .from('achievements')
        .select('badge_key, unlocked_at')
        .eq('user_id', userId)

      if (!active) return
      if (fetchError) {
        setError(fetchError.message)
        setLoading(false)
        return
      }

      const map = {}
      for (const row of data ?? []) {
        map[row.badge_key] = row.unlocked_at
      }

      const newlyEarned = BADGE_DEFS.filter(
        (badge) => !map[badge.key] && badge.check(profile)
      )

      if (newlyEarned.length > 0) {
        const rowsToInsert = newlyEarned.map((b) => ({
          user_id: userId,
          badge_key: b.key,
        }))
        const { error: insertError } = await supabase
          .from('achievements')
          .insert(rowsToInsert)

        if (active && !insertError) {
          const nowIso = new Date().toISOString()
          for (const b of newlyEarned) {
            map[b.key] = nowIso
          }
          setRecentUnlock(newlyEarned[newlyEarned.length - 1].title)
        }
      }

      setUnlockedMap(map)
      setLoading(false)
    }

    syncAndLoad()
    return () => {
      active = false
    }
  }, [userId, profile, isOnline])

  const unlockedCount = BADGE_DEFS.filter((b) => Boolean(unlockedMap[b.key])).length

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-brand text-lg tracking-wider">ACHIEVEMENTS</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Milestones unlocked automatically from your XP, streak &amp; consistency.
          </p>
        </div>
        <span className="text-xs font-semibold">
          {unlockedCount} / {BADGE_DEFS.length} Unlocked
        </span>
      </div>

      {recentUnlock && (
        <div
          className="rounded-2xl border px-4 py-3 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--accent)',
          }}
        >
          Unlocked badge: <span className="font-semibold">{recentUnlock}</span>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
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
          Checking achievements...
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {BADGE_DEFS.map((badge) => {
            const unlockedAt = unlockedMap[badge.key]
            const isUnlocked = Boolean(unlockedAt)

            return (
              <div
                key={badge.key}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 transition ${
                  isUnlocked ? '' : 'opacity-60'
                }`}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: isUnlocked ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: isUnlocked ? 'var(--accent)' : 'var(--bg-muted)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <BadgeSvg badgeKey={badge.key} unlocked={isUnlocked} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{badge.title}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {badge.desc}
                  </p>
                  <p className="mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {isUnlocked
                      ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                      : 'Locked'}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

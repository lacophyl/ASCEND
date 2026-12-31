import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { signOut } from './lib/auth'
import AuthGate from './components/AuthGate'
import Leaderboard from './components/Leaderboard'
import MyProgress from './components/MyProgress'
import AdminPanel from './components/AdminPanel'
import Achievements from './components/Achievements'

function xpToLevel(totalXp) {
  return Math.floor((Number(totalXp) || 0) / 100) + 1
}

function xpProgressPct(totalXp) {
  return (Number(totalXp) || 0) % 100
}

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [authReady, setAuthReady] = useState(false)
  const [tab, setTab] = useState('leaderboard')
  const [adminAlertCount, setAdminAlertCount] = useState(0)
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)

  const [showSignOutModal, setShowSignOutModal] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [pwBusy, setPwBusy] = useState(false)
  const [pwMessage, setPwMessage] = useState('')
  const [pwError, setPwError] = useState('')

  useEffect(() => {
    const on = () => setIsOnline(true)
    const off = () => setIsOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => {
    let active = true

    async function init() {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession()

      if (!active) return
      setSession(currentSession)
      setAuthReady(true)
    }

    init()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setProfileLoading(false)
        setAdminAlertCount(0)
        setTab('leaderboard')
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session?.user?.id) return
    let active = true

    async function loadProfile() {
      setProfileLoading(true)
      const { data } = await supabase
        .from('profiles')
        .select('id, alias, first_name, role, is_approved, total_xp, current_streak, consistency_pct')
        .eq('id', session.user.id)
        .single()

      if (!active) return
      if (!data) {
        setProfile(null)
        await signOut()
      } else {
        setProfile(data)
      }
      setProfileLoading(false)
    }

    loadProfile()
    return () => {
      active = false
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!session?.user?.id || profile?.role !== 'admin') return
    let active = true

    async function checkAdminAlerts() {
      const [resetRes, pendingRes] = await Promise.all([
        supabase
          .from('audit_logs')
          .select('id', { count: 'exact', head: true })
          .eq('event_type', 'password_reset_request'),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .neq('role', 'admin')
          .eq('is_approved', false),
      ])

      if (!active) return
      setAdminAlertCount((resetRes.count || 0) + (pendingRes.count || 0))
    }

    checkAdminAlerts()
    return () => {
      active = false
    }
  }, [session?.user?.id, profile?.role, tab])

  function handleXpEarned(amount) {
    setProfile((prev) =>
      prev ? { ...prev, total_xp: (Number(prev.total_xp) || 0) + amount } : prev
    )
  }

  async function handleConfirmSignOut() {
    setShowSignOutModal(false)
    await signOut()
  }

  async function handlePasswordUpdate(e) {
    e.preventDefault()
    setPwError('')
    setPwMessage('')

    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.')
      return
    }

    setPwBusy(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setPwError(error.message)
    } else {
      setPwMessage('Password updated.')
      setNewPassword('')
      setConfirmPassword('')
    }
    setPwBusy(false)
  }

  if (!authReady || (session && profileLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm opacity-70">
        Loading ASCEND...
      </div>
    )
  }

  if (!session || !profile) {
    return <AuthGate />
  }

  const isAdmin = profile?.role === 'admin'
  const isApproved = isAdmin || profile?.is_approved === true

  if (!isApproved) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
        <div
          className="rounded-2xl border p-6 text-center shadow-xl"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <img
            src="/icon.png"
            alt="ASCEND"
            className="mx-auto mb-3 h-12 w-12 rounded-xl object-cover"
          />
          <h1 className="font-brand text-lg tracking-widest">WAITING FOR APPROVAL</h1>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Your invite was redeemed as{' '}
            <span className="font-semibold text-white">{profile?.alias || 'member'}</span>.
            The admin will verify your first name and activate your access shortly.
          </p>

          <div className="mx-auto mt-6 max-w-xs text-left">
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  ✓
                </span>
                <span className="h-6 w-0.5" style={{ backgroundColor: 'var(--accent)' }} />
              </div>
              <div className="pt-0.5">
                <p className="text-xs font-semibold">Signed Up</p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Invite code redeemed
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span
                  className="flex h-6 w-6 animate-pulse items-center justify-center rounded-full border-2 text-[10px] font-bold"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--accent)',
                  }}
                >
                  2
                </span>
                <span className="h-6 w-0.5" style={{ backgroundColor: 'var(--border-subtle)' }} />
              </div>
              <div className="pt-0.5">
                <p className="text-xs font-semibold">Waiting for Approval</p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Admin is verifying your first name
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border text-[10px] opacity-50"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-muted)',
                  }}
                >
                  3
                </span>
              </div>
              <div className="pt-0.5 opacity-55">
                <p className="text-xs font-semibold">Approved</p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Full access to ASCEND
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirmSignOut}
            className="mt-6 w-full rounded-xl py-2.5 text-xs font-semibold text-white transition"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Return
          </button>
        </div>
      </div>
    )
  }

  const totalXp = Number(profile?.total_xp) || 0
  const level = xpToLevel(totalXp)
  const levelPct = xpProgressPct(totalXp)

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-6">
      {!isOnline && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200">
          You&apos;re offline. Leaderboard shows last saved data; new quests will queue and sync when you reconnect.
        </div>
      )}

      <header
        className="mb-6 rounded-2xl border px-4 py-3"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/icon.png"
              alt="ASCEND"
              className="h-9 w-9 rounded-lg object-cover"
            />
            <div>
              <h1 className="font-brand text-base tracking-widest">ASCEND</h1>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {isAdmin
                  ? `${profile?.alias} • ADMIN`
                  : `${profile?.alias} • LVL ${level} • ${totalXp} XP`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPwError('')
                setPwMessage('')
                setNewPassword('')
                setConfirmPassword('')
                setShowSettingsModal(true)
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl border opacity-80 transition hover:opacity-100"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
              aria-label="Settings"
              title="Settings"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .66.26 1.3.73 1.77.47.47 1.11.73 1.77.73H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setShowSignOutModal(true)}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium opacity-80 transition hover:opacity-100"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              Sign Out
            </button>
          </div>
        </div>

        {!isAdmin && (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
              <span>LVL {level}</span>
              <span>
                {levelPct} / 100 XP to LVL {level + 1}
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-muted)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${levelPct}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          </div>
        )}
      </header>

      <nav
        className="mb-6 inline-flex w-full rounded-xl p-1 text-xs sm:w-auto"
        style={{ backgroundColor: 'var(--bg-muted)' }}
      >
        <button
          type="button"
          onClick={() => setTab('leaderboard')}
          className={`flex-1 rounded-lg px-4 py-2 font-medium transition sm:flex-none ${
            tab === 'leaderboard' ? 'shadow' : 'opacity-70'
          }`}
          style={
            tab === 'leaderboard'
              ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
              : undefined
          }
        >
          Leaderboard
        </button>

        {!isAdmin && (
          <button
            type="button"
            onClick={() => setTab('progress')}
            className={`flex-1 rounded-lg px-4 py-2 font-medium transition sm:flex-none ${
              tab === 'progress' ? 'shadow' : 'opacity-70'
            }`}
            style={
              tab === 'progress'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            My Progress
          </button>
        )}

        {!isAdmin && (
          <button
            type="button"
            onClick={() => setTab('achievements')}
            className={`flex-1 rounded-lg px-4 py-2 font-medium transition sm:flex-none ${
              tab === 'achievements' ? 'shadow' : 'opacity-70'
            }`}
            style={
              tab === 'achievements'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            Achievements
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('admin')}
            className={`relative flex-1 rounded-lg px-4 py-2 font-medium transition sm:flex-none ${
              tab === 'admin' ? 'shadow' : 'opacity-70'
            }`}
            style={
              tab === 'admin'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            Admin
            {adminAlertCount > 0 && (
              <span
                className="ml-1.5 inline-flex h-2 w-2 animate-pulse rounded-full bg-amber-400 align-middle"
                title={`${adminAlertCount} pending action(s)`}
              />
            )}
          </button>
        )}
      </nav>

      <main>
        {tab === 'leaderboard' && <Leaderboard currentUserId={session.user.id} isOnline={isOnline} />}
        {tab === 'progress' && !isAdmin && (
          <MyProgress
            userId={session.user.id}
            onXpEarned={handleXpEarned}
            isOnline={isOnline}
          />
        )}
        {tab === 'achievements' && !isAdmin && (
          <Achievements
            userId={session.user.id}
            profile={profile}
            isOnline={isOnline}
          />
        )}
        {tab === 'admin' && isAdmin && <AdminPanel onAlertsChange={setAdminAlertCount} />}
      </main>

      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-brand text-sm tracking-widest">SETTINGS</h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="text-xs opacity-60 hover:opacity-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={handlePasswordUpdate} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs uppercase tracking-wider opacity-80">
                  Change Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    minLength={6}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="w-full rounded-xl border px-3 py-2.5 pr-14 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] opacity-75 hover:opacity-100"
                  >
                    {showNewPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase tracking-wider opacity-80">
                  Confirm Password
                </label>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </div>

              {pwError && (
                <p className="rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
                  {pwError}
                </p>
              )}
              {pwMessage && (
                <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                  {pwMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={pwBusy}
                className="w-full rounded-xl py-2.5 text-xs font-semibold text-white transition disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {pwBusy ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showSignOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div
            className="w-full max-w-xs rounded-2xl border p-5 text-center shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h2 className="font-brand text-sm tracking-widest">SIGN OUT?</h2>
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              You&apos;ll need your alias and password to sign back in.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowSignOutModal(false)}
                className="rounded-xl border py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSignOut}
                className="rounded-xl py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

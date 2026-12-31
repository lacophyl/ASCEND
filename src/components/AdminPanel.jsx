import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { validateAlias } from '../lib/auth'

const BADGE_LABELS = {
  first_step: 'First Step',
  level_2: 'Rising Spark',
  streak_3: 'Three-Day Spark',
  xp_250: 'Quarter Grand',
  level_5: 'Momentum',
  xp_500: 'Ascendant',
  streak_7: 'Iron Week',
  level_10: 'Vanguard',
  xp_1000: 'Kilopoint',
  streak_14: 'Fortnight Force',
  streak_21: 'Habit Forged',
  streak_30: 'Monthly Titan',
  consistency_80: 'Locked In',
  consistency_95: 'Unshakeable',
  xp_2500: 'Apex Climber',
}

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)]
  }
  return `ASCEND-${suffix}`
}

function xpToLevel(totalXp) {
  return Math.floor((Number(totalXp) || 0) / 100) + 1
}

export default function AdminPanel({ onAlertsChange }) {
  const [users, setUsers] = useState([])
  const [invites, setInvites] = useState([])
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [creating, setCreating] = useState(false)
  const [busyKey, setBusyKey] = useState('')
  const [error, setError] = useState('')

  const [editingUser, setEditingUser] = useState(null)
  const [aliasDraft, setAliasDraft] = useState('')

  const [viewingUser, setViewingUser] = useState(null)
  const [userBadges, setUserBadges] = useState([])
  const [badgesLoading, setBadgesLoading] = useState(false)

  const [pwTarget, setPwTarget] = useState(null)
  const [pwDraft, setPwDraft] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [showPwDraft, setShowPwDraft] = useState(false)

  const [removeTarget, setRemoveTarget] = useState(null)
  const [releaseTarget, setReleaseTarget] = useState(null)
  const [releaseConfirmText, setReleaseConfirmText] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    let active = true

    async function loadAdminData() {
      const [usersRes, invitesRes, logsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, alias, first_name, role, is_approved, total_xp, current_streak, consistency_pct, created_at')
          .neq('role', 'admin')
          .order('is_approved', { ascending: true })
          .order('created_at', { ascending: false }),
        supabase
          .from('invite_codes')
          .select('code, is_used, used_by_alias, created_at')
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('audit_logs')
          .select('id, event_type, target_alias, details, created_at')
          .order('created_at', { ascending: false })
          .limit(25),
      ])

      if (!active) return

      const loadedUsers = usersRes.data ?? []
      const loadedInvites = invitesRes.data ?? []
      const loadedLogs = logsRes.data ?? []

      if (usersRes.error) setError(usersRes.error.message)
      else setUsers(loadedUsers)

      if (invitesRes.error) setError(invitesRes.error.message)
      else setInvites(loadedInvites)

      if (logsRes.error) setError(logsRes.error.message)
      else setLogs(loadedLogs)

      if (onAlertsChange) {
        const pendingUsers = loadedUsers.filter((u) => !u.is_approved).length
        const resetReqs = loadedLogs.filter(
          (l) => l.event_type === 'password_reset_request'
        ).length
        onAlertsChange(pendingUsers + resetReqs)
      }

      setLoading(false)
    }

    loadAdminData()
    return () => {
      active = false
    }
  }, [refreshTick, onAlertsChange])

  async function handleCreateInvite() {
    setCreating(true)
    setError('')

    const code = generateInviteCode()
    const { error: insertError } = await supabase
      .from('invite_codes')
      .insert({ code })

    if (insertError) setError(insertError.message)
    else setRefreshTick((t) => t + 1)

    setCreating(false)
  }

  async function handleReleaseInvite(code) {
    setBusyKey(`release-${code}`)
    setError('')
    const { error: rpcError } = await supabase.rpc('admin_release_invite_code', {
      code_input: code,
    })
    if (rpcError) setError(rpcError.message)
    else setRefreshTick((t) => t + 1)
    setBusyKey('')
  }

  async function handleDeleteInvite(code) {
    setBusyKey(`delete-${code}`)
    setError('')
    const { error: delError } = await supabase
      .from('invite_codes')
      .delete()
      .eq('code', code)
      .eq('is_used', false)
    if (delError) setError(delError.message)
    else setRefreshTick((t) => t + 1)
    setBusyKey('')
  }

  async function handleApproveUser(userId) {
    setBusyKey(`approve-${userId}`)
    setError('')
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ is_approved: true })
      .eq('id', userId)
    if (updateError) setError(updateError.message)
    else setRefreshTick((t) => t + 1)
    setBusyKey('')
  }

  function openEditAlias(member) {
    setEditingUser(member)
    setAliasDraft(member.alias)
    setError('')
  }

  async function handleSaveAlias(e) {
    e.preventDefault()
    if (!editingUser) return

    const validationError = validateAlias(aliasDraft)
    if (validationError) {
      setError(validationError)
      return
    }

    const cleanAlias = aliasDraft.trim()
    setBusyKey(`edit-${editingUser.id}`)
    setError('')

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ alias: cleanAlias })
      .eq('id', editingUser.id)

    if (updateError) {
      setError(updateError.message)
    } else {
      await supabase.from('audit_logs').insert({
        event_type: 'alias_updated',
        target_alias: cleanAlias,
        details: `Changed from ${editingUser.alias} to ${cleanAlias}.`,
      })
      setEditingUser(null)
      setRefreshTick((t) => t + 1)
    }

    setBusyKey('')
  }

  async function handleAdminResetPassword(e) {
    e.preventDefault()
    if (!pwTarget) return
    setError('')

    if (pwDraft.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (pwDraft !== pwConfirm) {
      setError('Passwords do not match.')
      return
    }

    setBusyKey(`pw-${pwTarget.id}`)
    const { data, error: fnError } = await supabase.functions.invoke('admin-reset-password', {
      body: {
        target_user_id: pwTarget.id,
        target_alias: pwTarget.alias,
        new_password: pwDraft,
      },
    })

    if (fnError || data?.error) {
      setError(fnError?.message || data?.error || 'Password reset failed.')
    } else {
      setPwTarget(null)
      setPwDraft('')
      setPwConfirm('')
      setRefreshTick((t) => t + 1)
    }
    setBusyKey('')
  }

  async function handleConfirmRemoveUser() {
    if (!removeTarget) return

    setBusyKey(`remove-${removeTarget.id}`)
    setError('')

    const { error: rpcError } = await supabase.rpc('admin_remove_member', {
      target_user_id: removeTarget.id,
      release_invite: true,
    })

    if (rpcError) {
      setError(rpcError.message)
    } else {
      setRemoveTarget(null)
      setRefreshTick((t) => t + 1)
    }

    setBusyKey('')
  }

  async function openAchievements(member) {
    setViewingUser(member)
    setBadgesLoading(true)
    setUserBadges([])

    const { data, error: badgeError } = await supabase
      .from('achievements')
      .select('badge_key, unlocked_at')
      .eq('user_id', member.id)
      .order('unlocked_at', { ascending: false })

    if (badgeError) setError(badgeError.message)
    else setUserBadges(data ?? [])
    setBadgesLoading(false)
  }

  const resetRequestedAliases = new Set(
    logs
      .filter((entry) => entry.event_type === 'password_reset_request' && entry.target_alias)
      .map((entry) => entry.target_alias.toLowerCase())
  )

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-brand text-lg tracking-wider">ADMIN</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Members, invite codes &amp; minimal audit log.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateInvite}
          disabled={creating}
          className="w-full rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition disabled:opacity-60 sm:w-auto sm:py-2"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {creating ? 'Generating...' : 'Generate Invite'}
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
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
          Loading admin data...
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-80">
              Members ({users.length})
            </h3>
            {users.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No members yet. Generate an invite code to onboard someone.
              </p>
            ) : (
              <div className="space-y-3">
                {users.map((u) => {
                  const hasResetReq = resetRequestedAliases.has(u.alias.toLowerCase())

                  return (
                    <div
                      key={u.id}
                      className="flex flex-col gap-3 rounded-xl px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      style={{ backgroundColor: 'var(--bg-muted)' }}
                    >
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          <span className="truncate">{u.alias}</span>
                          {hasResetReq && (
                            <span
                              className="inline-flex h-2 w-2 shrink-0 rounded-full bg-amber-400"
                              title="Password reset requested"
                            />
                          )}
                          {u.first_name && (
                            <span className="font-normal opacity-75">
                              ({u.first_name})
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          LVL {xpToLevel(u.total_xp)} • {u.total_xp ?? 0} XP • {u.current_streak ?? 0}d streak •{' '}
                          {u.is_approved ? 'Approved' : 'Pending'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                        {!u.is_approved && (
                          <button
                            type="button"
                            disabled={busyKey === `approve-${u.id}`}
                            onClick={() => handleApproveUser(u.id)}
                            className="col-span-2 rounded-lg px-3 py-2 text-[11px] font-semibold text-white sm:col-span-1 sm:py-1.5"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openAchievements(u)}
                          className="rounded-lg border px-2.5 py-2 text-[11px] opacity-85 hover:opacity-100 sm:py-1.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          Badges
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditAlias(u)}
                          className="rounded-lg border px-2.5 py-2 text-[11px] opacity-85 hover:opacity-100 sm:py-1.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          Edit Alias
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPwTarget(u)
                            setPwDraft('')
                            setPwConfirm('')
                            setShowPwDraft(false)
                            setError('')
                          }}
                          className={`rounded-lg border px-2.5 py-2 text-[11px] transition sm:py-1.5 ${
                            hasResetReq
                              ? 'border-amber-400/40 bg-amber-500/15 font-medium text-amber-200 hover:bg-amber-500/25'
                              : 'opacity-85 hover:opacity-100'
                          }`}
                          style={hasResetReq ? undefined : { borderColor: 'var(--border-subtle)' }}
                        >
                          Reset PW
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemoveTarget(u)}
                          className="rounded-lg border border-rose-300/30 bg-rose-500/15 px-2.5 py-2 text-[11px] text-rose-100 transition hover:bg-rose-500/25 sm:py-1.5"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-80">
                Invite Codes ({invites.length})
              </h3>
              {invites.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  No invite codes found.
                </p>
              ) : (
                <div className="space-y-2">
                  {invites.map((item) => (
                    <div
                      key={item.code}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs"
                      style={{ backgroundColor: 'var(--bg-muted)' }}
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-medium">{item.code}</span>
                        {item.used_by_alias && (
                          <span className="ml-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            ({item.used_by_alias})
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.is_used ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReleaseTarget(item.code)
                              setReleaseConfirmText('')
                            }}
                            className="rounded-lg border px-2.5 py-1.5 text-[10px] opacity-85 hover:opacity-100"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            Release
                          </button>
                        ) : (
                          <>
                            <span className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                              Available
                            </span>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item.code)}
                              className="rounded-lg border border-rose-300/30 bg-rose-500/15 px-2.5 py-1.5 text-[10px] text-rose-100 transition hover:bg-rose-500/25"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider opacity-80">
                Audit Log ({logs.length})
              </h3>
              {logs.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  No audit entries yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {logs.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl px-3 py-2 text-xs"
                      style={{ backgroundColor: 'var(--bg-muted)' }}
                    >
                      <p className="font-medium">
                        {entry.event_type}
                        {entry.target_alias ? ` · ${entry.target_alias}` : ''}
                      </p>
                      {entry.details && (
                        <p className="text-[11px] opacity-80">{entry.details}</p>
                      )}
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {new Date(entry.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <form
            onSubmit={handleSaveAlias}
            className="w-full max-w-sm space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h3 className="font-brand text-sm tracking-widest">EDIT ALIAS</h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Letters only, 2–13 characters.
            </p>
            <input
              type="text"
              maxLength={13}
              required
              value={aliasDraft}
              onChange={(e) => setAliasDraft(e.target.value.replace(/[^A-Za-z]/g, ''))}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-xl border py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === `edit-${editingUser.id}`}
                className="rounded-xl py-2.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {pwTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <form
            onSubmit={handleAdminResetPassword}
            className="w-full max-w-sm space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h3 className="font-brand text-sm tracking-widest">
              RESET PASSWORD · {pwTarget.alias}
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Set a new temporary password for{' '}
              <span className="font-semibold text-white">{pwTarget.alias}</span>, then share it with them privately.
            </p>
            <div className="relative">
              <input
                type={showPwDraft ? 'text' : 'password'}
                required
                minLength={6}
                value={pwDraft}
                onChange={(e) => setPwDraft(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full rounded-xl border px-3 py-2.5 pr-14 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPwDraft((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] opacity-75 hover:opacity-100"
              >
                {showPwDraft ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              type={showPwDraft ? 'text' : 'password'}
              required
              minLength={6}
              value={pwConfirm}
              onChange={(e) => setPwConfirm(e.target.value)}
              placeholder="Confirm new password"
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPwTarget(null)}
                className="rounded-xl border py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === `pw-${pwTarget.id}`}
                className="rounded-xl py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {busyKey === `pw-${pwTarget.id}` ? 'Updating...' : 'Set Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {viewingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div
            className="w-full max-w-sm space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-brand text-sm tracking-widest">
                {viewingUser.alias} BADGES
              </h3>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="text-xs opacity-60 hover:opacity-100"
              >
                Close
              </button>
            </div>
            {badgesLoading ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Loading badges...
              </p>
            ) : userBadges.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No achievements unlocked yet.
              </p>
            ) : (
              <div className="space-y-2">
                {userBadges.map((b) => (
                  <div
                    key={b.badge_key}
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--bg-muted)' }}
                  >
                    <span className="font-medium">
                      {BADGE_LABELS[b.badge_key] || b.badge_key}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {new Date(b.unlocked_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div
            className="w-full max-w-sm space-y-3 rounded-2xl border p-5 text-center shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h3 className="font-brand text-sm tracking-widest text-rose-200">REMOVE MEMBER?</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Remove <span className="font-semibold text-white">{removeTarget.alias}</span>
              {removeTarget.first_name ? ` (${removeTarget.first_name})` : ''}? Their account access will be revoked and their invite code will become available again.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="rounded-xl border py-2.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === `remove-${removeTarget.id}`}
                onClick={handleConfirmRemoveUser}
                className="rounded-xl border border-rose-300/35 bg-rose-500/25 py-2.5 text-xs font-semibold text-rose-50 transition hover:bg-rose-500/35 disabled:opacity-50"
              >
                {busyKey === `remove-${removeTarget.id}` ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {releaseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div
            className="w-full max-w-sm space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h3 className="font-brand text-sm tracking-widest">RELEASE INVITE CODE</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Type <span className="font-mono font-semibold text-white">RELEASE</span> to unbind{' '}
              <span className="font-mono text-white">{releaseTarget}</span>, delete its bound account, and make the code available again.
            </p>
            <input
              type="text"
              value={releaseConfirmText}
              onChange={(e) => setReleaseConfirmText(e.target.value.toUpperCase())}
              placeholder="Type RELEASE"
              autoCapitalize="characters"
              autoCorrect="off"
              className="w-full rounded-xl border px-3 py-2.5 font-mono text-sm uppercase outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReleaseTarget(null)}
                className="rounded-xl border py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  releaseConfirmText.trim().toUpperCase() !== 'RELEASE' ||
                  busyKey === `release-${releaseTarget}`
                }
                onClick={async () => {
                  await handleReleaseInvite(releaseTarget)
                  setReleaseTarget(null)
                }}
                className="rounded-xl border border-rose-300/35 bg-rose-500/25 py-2.5 text-xs font-semibold text-rose-50 transition hover:bg-rose-500/35 disabled:opacity-40"
              >
                Release &amp; Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div
            className="w-full max-w-xs space-y-3 rounded-2xl border p-5 text-center shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h3 className="font-brand text-sm tracking-widest">DELETE CODE?</h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Permanently delete <span className="font-mono text-white">{deleteTarget}</span>?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === `delete-${deleteTarget}`}
                onClick={async () => {
                  await handleDeleteInvite(deleteTarget)
                  setDeleteTarget(null)
                }}
                className="rounded-xl border border-rose-300/35 bg-rose-500/25 py-2.5 text-xs font-semibold text-rose-50 transition hover:bg-rose-500/35 disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

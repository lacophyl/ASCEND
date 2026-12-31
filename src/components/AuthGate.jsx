import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { signInWithAlias, signUpWithInvite } from '../lib/auth'

export default function AuthGate({ onSuccess }) {
  const [mode, setMode] = useState('login')
  const [inviteCode, setInviteCode] = useState('')
  const [firstName, setFirstName] = useState('')
  const [alias, setAlias] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetAlias, setResetAlias] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetMsg, setResetMsg] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)

    try {
      if (mode === 'signup') {
        await signUpWithInvite({ inviteCode, alias, firstName, password })
      } else {
        await signInWithAlias(alias, password)
      }
      onSuccess?.()
    } catch (err) {
      setError(err?.message || 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRequestReset(e) {
    e.preventDefault()
    setResetBusy(true)
    setResetMsg('')
    setError('')

    const { error: rpcError } = await supabase.rpc('request_password_reset', {
      alias_input: resetAlias,
    })

    if (rpcError) {
      setError(rpcError.message)
    } else {
      setResetMsg('Request sent. The admin will verify you and reset your password.')
      setResetAlias('')
    }

    setResetBusy(false)
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div
        className="rounded-2xl border p-6 shadow-xl"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mb-6 text-center">
          <img
            src="/icon.png"
            alt="ASCEND"
            className="mx-auto mb-3 h-14 w-14 rounded-xl object-cover"
          />
          <h1 className="font-brand text-2xl tracking-widest">ASCEND</h1>
          <p className="font-subtitle mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
            PERSONAL PROGRESSION NETWORK
          </p>
          <p className="font-tagline mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Level up. Together.
          </p>
        </div>

        <div
          className="mb-5 grid grid-cols-2 rounded-xl p-1 text-xs"
          style={{ backgroundColor: 'var(--bg-muted)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`rounded-lg py-2 font-medium transition ${
              mode === 'login' ? 'shadow' : 'opacity-70'
            }`}
            style={
              mode === 'login'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup')
              setError('')
            }}
            className={`rounded-lg py-2 font-medium transition ${
              mode === 'signup' ? 'shadow' : 'opacity-70'
            }`}
            style={
              mode === 'signup'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : undefined
            }
          >
            Redeem Invite
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="mb-1 block text-xs uppercase tracking-wider opacity-80">
                  Invite Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={16}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="ASCEND-XXXXXX"
                  className="w-full rounded-xl border px-3 py-2.5 text-sm uppercase outline-none"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs uppercase tracking-wider opacity-80">
                    First Name
                  </label>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Admin only
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="For admin approval only"
                  className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </div>
            </>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs uppercase tracking-wider opacity-80">
                Alias
              </label>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Letters only, max 13
              </span>
            </div>
            <input
              type="text"
              required
              maxLength={13}
              value={alias}
              onChange={(e) => setAlias(e.target.value.replace(/[^A-Za-z]/g, ''))}
              placeholder="e.g. kairo"
              autoComplete="username"
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs uppercase tracking-wider opacity-80">
                Password
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true)
                    setResetMsg('')
                    setError('')
                  }}
                  className="text-[11px] opacity-80 hover:opacity-100"
                  style={{ color: 'var(--accent)' }}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl border px-3 py-2.5 pr-16 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[11px] font-medium opacity-75 hover:opacity-100"
                style={{ color: 'var(--text-muted)' }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {busy ? 'Working...' : mode === 'login' ? 'Enter ASCEND' : 'Claim Invite'}
          </button>
        </form>
      </div>

      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <form
            onSubmit={handleRequestReset}
            className="w-full max-w-sm space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h2 className="font-brand text-sm tracking-widest">RESET PASSWORD</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Enter your alias. The admin will get a notification and contact you to set a new password.
            </p>
            <input
              type="text"
              required
              maxLength={13}
              value={resetAlias}
              onChange={(e) => setResetAlias(e.target.value.replace(/[^A-Za-z]/g, ''))}
              placeholder="e.g. kairo"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            {resetMsg && (
              <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {resetMsg}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="rounded-xl border py-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Close
              </button>
              <button
                type="submit"
                disabled={resetBusy}
                className="rounded-xl py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {resetBusy ? 'Sending...' : 'Notify Admin'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

import { supabase } from './supabase'

export const ALIAS_REGEX = /^[A-Za-z]{2,13}$/

export function validateAlias(alias) {
  const trimmed = alias.trim()
  if (!ALIAS_REGEX.test(trimmed)) {
    return 'Alias must be 2–13 letters only (no numbers, spaces, or symbols).'
  }
  return null
}

export function aliasToEmail(alias) {
  const clean = alias.trim().toLowerCase().replace(/[^a-z]/g, '')
  return `${clean}@ascend.local`
}

export async function signInWithAlias(alias, password) {
  const validationError = validateAlias(alias)
  if (validationError) throw new Error(validationError)

  const email = aliasToEmail(alias)
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  if (error) throw error
  return data
}

export async function signUpWithInvite({ inviteCode, alias, firstName, password }) {
  const validationError = validateAlias(alias)
  if (validationError) throw new Error(validationError)

  const cleanAlias = alias.trim()
  const cleanFirst = (firstName || '').trim().slice(0, 30)
  const cleanCode = inviteCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
  const email = aliasToEmail(cleanAlias)

  if (!cleanCode) {
    throw new Error('Please enter a valid invite code.')
  }
  if (!cleanFirst) {
    throw new Error('Please enter your first name for admin verification.')
  }

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
  })
  if (authError) throw authError

  const { data: profile, error: rpcError } = await supabase.rpc(
    'redeem_invite_and_create_profile',
    {
      invite_code_input: cleanCode,
      alias_input: cleanAlias,
      first_name_input: cleanFirst,
    }
  )

  if (rpcError) throw rpcError
  return { auth: authData, profile }
}


export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

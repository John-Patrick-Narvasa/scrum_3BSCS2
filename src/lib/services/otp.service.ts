// ============================================================================
// OTP & PENDING REGISTRATION SECURITY SERVICE
// Keeps unverified user data in encrypted/HMAC-signed temporary state
// without inserting into Supabase tables before OTP confirmation.
// ============================================================================

import crypto from 'crypto'

function getOtpSecret(): string {
  const secret = process.env.OTP_SECRET || process.env.SUPABASE_JWT_SECRET
  if (!secret) {
    throw new Error(
      'Missing required OTP_SECRET (or SUPABASE_JWT_SECRET) environment variable.'
    )
  }
  return secret
}

function getEncryptionKey(): Buffer {
  return crypto.scryptSync(getOtpSecret(), 'hope_salt', 32)
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP
 */
export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString()
}

/**
 * Creates an HMAC signature for a payload string
 */
function signPayload(payload: string): string {
  return crypto.createHmac('sha256', getOtpSecret()).update(payload).digest('hex')
}

export interface PendingRegistrationData {
  email: string
  passwordHash: string // hashed with salt to avoid storing raw password in cookie
  firstName: string
  lastName: string
  otpHash: string
  expiresAt: number
}

function hashPassword(password: string): string {
  return crypto.createHmac('sha256', getOtpSecret()).update(password).digest('hex')
}

export function encodePendingRegistration(data: {
  mode?: 'email_signup' | 'google_signup'
  email: string
  password?: string
  firstName: string
  lastName: string
  idToken?: string
  nonce?: string
  otp: string
  expiresAt: number
}): string {
  // We use symmetric encryption (AES-256-GCM) so the password or Google idToken
  // can be retrieved ONLY on successful OTP verification to provision into Supabase Auth.
  const key = getEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)

  const rawJson = JSON.stringify({
    mode: data.mode ?? 'email_signup',
    email: data.email.trim().toLowerCase(),
    password: data.password ?? '',
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    idToken: data.idToken,
    nonce: data.nonce,
    otp: data.otp.trim(),
    expiresAt: data.expiresAt,
  })

  let encrypted = cipher.update(rawJson, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  const tag = cipher.getAuthTag().toString('hex')

  return `${iv.toString('hex')}:${tag}:${encrypted}`
}

export function decodePendingRegistration(token: string): {
  mode?: 'email_signup' | 'google_signup'
  email: string
  password: string
  firstName: string
  lastName: string
  idToken?: string
  nonce?: string
  otp: string
  expiresAt: number
} | null {
  const key = getEncryptionKey()
  try {
    const [ivHex, tagHex, encryptedHex] = token.split(':')
    if (!ivHex || !tagHex || !encryptedHex) return null

    const iv = Buffer.from(ivHex, 'hex')
    const tag = Buffer.from(tagHex, 'hex')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return JSON.parse(decrypted)
  } catch {
    return null
  }
}

export interface PendingResetData {
  email: string
  otp: string
  expiresAt: number
}

export function encodePendingReset(data: PendingResetData): string {
  const json = JSON.stringify(data)
  const sig = signPayload(json)
  return Buffer.from(`${json}::${sig}`).toString('base64url')
}

export function decodePendingReset(token: string): PendingResetData | null {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8')
    const [json, sig] = raw.split('::')
    if (!json || !sig) return null

    const expectedSig = signPayload(json)
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null
    }

    return JSON.parse(json)
  } catch {
    return null
  }
}

export function encodeResetVerified(email: string): string {
  const json = JSON.stringify({
    email: email.trim().toLowerCase(),
    verifiedAt: Date.now(),
    expiresAt: Date.now() + 15 * 60 * 1000, // 15 minutes to set new password
  })
  const sig = signPayload(json)
  return Buffer.from(`${json}::${sig}`).toString('base64url')
}

export function decodeResetVerified(token: string): { email: string; expiresAt: number } | null {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8')
    const [json, sig] = raw.split('::')
    if (!json || !sig) return null

    const expectedSig = signPayload(json)
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null
    }

    const data = JSON.parse(json)
    if (Date.now() > data.expiresAt) return null
    return data
  } catch {
    return null
  }
}

export interface PendingGoogleOAuthState {
  state: string
  flow: 'login' | 'register'
  nonce: string
  expiresAt: number
}

export function encodeGoogleOAuthState(data: PendingGoogleOAuthState): string {
  const json = JSON.stringify(data)
  const sig = signPayload(json)
  return Buffer.from(`${json}::${sig}`).toString('base64url')
}

export function decodeGoogleOAuthState(token: string): PendingGoogleOAuthState | null {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8')
    const [json, sig] = raw.split('::')
    if (!json || !sig) return null

    const expectedSig = signPayload(json)
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null
    }

    const data = JSON.parse(json) as PendingGoogleOAuthState
    if (Date.now() > data.expiresAt) return null
    return data
  } catch {
    return null
  }
}

export interface PendingPasswordRemovalData {
  userId: string
  email: string
  otp: string
  expiresAt: number
}

export function encodePendingPasswordRemoval(data: PendingPasswordRemovalData): string {
  const json = JSON.stringify(data)
  const sig = signPayload(json)
  return Buffer.from(`${json}::${sig}`).toString('base64url')
}

export function decodePendingPasswordRemoval(token: string): PendingPasswordRemovalData | null {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8')
    const [json, sig] = raw.split('::')
    if (!json || !sig) return null

    const expectedSig = signPayload(json)
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null
    }

    const data = JSON.parse(json) as PendingPasswordRemovalData
    if (Date.now() > data.expiresAt) return null
    return data
  } catch {
    return null
  }
}

import { describe, it, expect } from 'vitest'
import { validatePasswordStrength } from '@/components/PasswordRequirementTooltip'
import {
  generateNumericOtp,
  encodePendingRegistration,
  decodePendingRegistration,
  encodePendingReset,
  decodePendingReset,
  encodeResetVerified,
  decodeResetVerified,
  encodeGoogleOAuthState,
  decodeGoogleOAuthState,
  encodePendingPasswordRemoval,
  decodePendingPasswordRemoval,
} from '@/lib/services/otp.service'
import { computeCareerPositionStatuses } from '@/lib/utils/job-history'

describe('Password Recommendation & Strength Validation', () => {
  it('identifies weak passwords lacking length', () => {
    const res = validatePasswordStrength('Ab1!')
    expect(res.hasMinLength).toBe(false)
    expect(res.allValid).toBe(false)
  })

  it('identifies passwords lacking uppercase', () => {
    const res = validatePasswordStrength('password123')
    expect(res.hasUppercase).toBe(false)
    expect(res.allValid).toBe(false)
  })

  it('identifies passwords lacking lowercase', () => {
    const res = validatePasswordStrength('PASSWORD123')
    expect(res.hasLowercase).toBe(false)
    expect(res.allValid).toBe(false)
  })

  it('identifies passwords lacking digits', () => {
    const res = validatePasswordStrength('PasswordOnly')
    expect(res.hasNumber).toBe(false)
    expect(res.allValid).toBe(false)
  })

  it('confirms compliant passwords meeting all criteria', () => {
    const res = validatePasswordStrength('SecureP@ssword123')
    expect(res.hasMinLength).toBe(true)
    expect(res.hasUppercase).toBe(true)
    expect(res.hasLowercase).toBe(true)
    expect(res.hasNumber).toBe(true)
    expect(res.allValid).toBe(true)
  })
})

describe('OTP & Pending Registration Security Service', () => {
  it('generates a 6-digit numeric OTP', () => {
    const otp = generateNumericOtp()
    expect(otp).toMatch(/^\d{6}$/)
  })

  it('safely encodes and decodes pending registration data', () => {
    const payload = {
      email: 'employee@hope.com',
      password: 'TemporaryPassword123',
      firstName: 'Maria',
      lastName: 'Santos',
      otp: '789123',
      expiresAt: Date.now() + 600000,
    }

    const token = encodePendingRegistration(payload)
    expect(typeof token).toBe('string')
    expect(token).not.toContain('TemporaryPassword123') // Encrypted payload

    const decoded = decodePendingRegistration(token)
    expect(decoded).not.toBeNull()
    expect(decoded?.email).toBe('employee@hope.com')
    expect(decoded?.password).toBe('TemporaryPassword123')
    expect(decoded?.otp).toBe('789123')
    expect(decoded?.firstName).toBe('Maria')
    expect(decoded?.lastName).toBe('Santos')
  })

  it('returns null when decoding corrupted pending registration tokens', () => {
    const decoded = decodePendingRegistration('invalid:token:corrupted')
    expect(decoded).toBeNull()
  })

  it('encodes and decodes pending reset requests', () => {
    const payload = {
      email: 'admin@hope.com',
      otp: '654321',
      expiresAt: Date.now() + 600000,
    }

    const token = encodePendingReset(payload)
    const decoded = decodePendingReset(token)

    expect(decoded).not.toBeNull()
    expect(decoded?.email).toBe('admin@hope.com')
    expect(decoded?.otp).toBe('654321')
  })

  it('rejects tampered reset tokens', () => {
    const token = encodePendingReset({
      email: 'admin@hope.com',
      otp: '654321',
      expiresAt: Date.now() + 600000,
    })

    const tampered = token.slice(0, -4) + 'abcd'
    const decoded = decodePendingReset(tampered)
    expect(decoded).toBeNull()
  })

  it('handles verified recovery token expiration', () => {
    const token = encodeResetVerified('user@hope.com')
    const decoded = decodeResetVerified(token)
    expect(decoded?.email).toBe('user@hope.com')
  })

  it('encodes and decodes Google OAuth state and google_signup pending registration', () => {
    const stateToken = encodeGoogleOAuthState({
      state: 'abc123state',
      flow: 'register',
      nonce: 'noncexyz',
      expiresAt: Date.now() + 600000,
    })
    const decodedState = decodeGoogleOAuthState(stateToken)
    expect(decodedState?.flow).toBe('register')
    expect(decodedState?.nonce).toBe('noncexyz')

    const regToken = encodePendingRegistration({
      mode: 'google_signup',
      email: 'google.user@gmail.com',
      firstName: 'Google',
      lastName: 'User',
      idToken: 'header.payload.sig',
      nonce: 'noncexyz',
      otp: '112233',
      expiresAt: Date.now() + 600000,
    })
    const decodedReg = decodePendingRegistration(regToken)
    expect(decodedReg?.mode).toBe('google_signup')
    expect(decodedReg?.idToken).toBe('header.payload.sig')
    expect(decodedReg?.otp).toBe('112233')
  })

  it('encodes and decodes password removal OTP tokens', () => {
    const token = encodePendingPasswordRemoval({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'user@gmail.com',
      otp: '445566',
      expiresAt: Date.now() + 600000,
    })
    const decoded = decodePendingPasswordRemoval(token)
    expect(decoded?.otp).toBe('445566')
    expect(decoded?.email).toBe('user@gmail.com')
  })
})

describe('Job History Current vs Separated Role Status', () => {
  it('marks latest active role <= today as current when sepdate is null, and latest_separated when separated', () => {
    const records = [
      { empno: 'E0001', jobcode: 'DEV', effdate: '2024-01-01', is_deleted: false, sepdate: null },
      { empno: 'E0001', jobcode: 'SR', effdate: '2025-06-01', is_deleted: false, sepdate: null },
      { empno: 'E0002', jobcode: 'ACC', effdate: '2023-03-01', is_deleted: false, sepdate: '2025-02-01' },
      { empno: 'E0002', jobcode: 'MGR', effdate: '2024-05-01', is_deleted: false, sepdate: '2025-02-01' },
      { empno: 'E0001', jobcode: 'VP', effdate: '2099-01-01', is_deleted: false, sepdate: null },
    ]
    const map = computeCareerPositionStatuses(records, records, '2026-12-06')
    expect(map.get('E0001|DEV|2024-01-01')).toBe('past')
    expect(map.get('E0001|SR|2025-06-01')).toBe('current')
    expect(map.get('E0001|VP|2099-01-01')).toBe('scheduled')
    expect(map.get('E0002|ACC|2023-03-01')).toBe('past')
    expect(map.get('E0002|MGR|2024-05-01')).toBe('latest_separated')
  })
})

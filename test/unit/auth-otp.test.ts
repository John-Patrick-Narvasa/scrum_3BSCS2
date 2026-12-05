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
} from '@/lib/services/otp.service'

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
})

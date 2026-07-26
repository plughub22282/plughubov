import { describe, expect, it } from 'vitest'
import { buildReferralInviteLink } from '../../src/main/referral-link'

describe('buildReferralInviteLink', () => {
  it('не выдаёт ссылку без настроенного домена', () => {
    expect(buildReferralInviteLink(undefined, 'ABCD-1234')).toBeUndefined()
    expect(buildReferralInviteLink('', 'ABCD-1234')).toBeUndefined()
  })

  it('собирает ссылку только для HTTPS-источника без пути', () => {
    expect(buildReferralInviteLink('https://plughub.app/', 'ABCD-1234'))
      .toBe('https://plughub.app/r/ABCD-1234')
    expect(buildReferralInviteLink('http://plughub.app', 'ABCD-1234')).toBeUndefined()
    expect(buildReferralInviteLink('https://plughub.app/base', 'ABCD-1234')).toBeUndefined()
  })

  it('не выдаёт ссылку без реферального кода', () => {
    expect(buildReferralInviteLink('https://plughub.app', undefined)).toBeUndefined()
  })
})

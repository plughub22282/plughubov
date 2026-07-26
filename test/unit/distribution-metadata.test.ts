import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(process.cwd())

describe('метаданные дистрибутива', () => {
  it('содержит автора, репозиторий и лицензию MIT', () => {
    const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8')) as {
      author?: string
      license?: string
      repository?: { type?: string; url?: string }
      build?: { files?: string[] }
    }

    expect(packageJson.author).toBe('plughub22282')
    expect(packageJson.license).toBe('MIT')
    expect(packageJson.repository).toEqual({
      type: 'git',
      url: 'git+https://github.com/plughub22282/plughubov.git'
    })
    expect(packageJson.build?.files).toContain('LICENSE')
  })

  it('публикует полный текст выбранной лицензии', () => {
    const license = readFileSync(join(root, 'LICENSE'), 'utf-8')

    expect(license).toContain('MIT License')
    expect(license).toContain('Copyright (c) 2024 plughub22282')
    expect(license).toContain('Permission is hereby granted, free of charge')
  })
})

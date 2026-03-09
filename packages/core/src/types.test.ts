import { describe, it, expect } from 'vitest'
import { 
  DotbackConfigSchema, 
  ThemeColorsSchema, 
  DEFAULT_WATCH_PATHS,
  DEFAULT_IGNORE_PATTERNS 
} from './types.js'

describe('DotbackConfigSchema', () => {
  it('parses valid config with all fields', () => {
    const input = {
      watch: {
        paths: ['~/.config/nvim', '~/.zshrc']
      },
      ignore: {
        patterns: ['*.log']
      },
      git: {
        auto_push: true,
        remote: 'origin',
        branch: 'main'
      },
      restore: {
        local_first: false
      }
    }

    const result = DotbackConfigSchema.parse(input)

    expect(result.watch.paths).toEqual(['~/.config/nvim', '~/.zshrc'])
    expect(result.ignore.patterns).toEqual(['*.log'])
    expect(result.git.auto_push).toBe(true)
    expect(result.git.remote).toBe('origin')
    expect(result.git.branch).toBe('main')
    expect(result.restore.local_first).toBe(false)
  })

  it('applies defaults for empty object', () => {
    const result = DotbackConfigSchema.parse({})

    expect(result.watch.paths).toEqual([...DEFAULT_WATCH_PATHS])
    expect(result.ignore.patterns).toEqual([...DEFAULT_IGNORE_PATTERNS])
    expect(result.git.auto_push).toBe(false)
    expect(result.git.remote).toBe('origin')
    expect(result.git.branch).toBe('main')
    expect(result.restore.local_first).toBe(true)
  })

  it('applies defaults for partial config', () => {
    const input = {
      watch: {
        paths: ['~/.vimrc']
      }
    }

    const result = DotbackConfigSchema.parse(input)

    expect(result.watch.paths).toEqual(['~/.vimrc'])
    expect(result.git.auto_push).toBe(false)
    expect(result.restore.local_first).toBe(true)
  })

  it('rejects invalid path types', () => {
    expect(() => {
      DotbackConfigSchema.parse({
        watch: { paths: [123, null] }
      })
    }).toThrow()
  })

  it('rejects invalid auto_push type', () => {
    expect(() => {
      DotbackConfigSchema.parse({
        git: { auto_push: 'yes' }
      })
    }).toThrow()
  })
})

describe('ThemeColorsSchema', () => {
  it('parses valid theme with all colors', () => {
    const input = {
      accent: '#ff0000',
      foreground: '#ffffff',
      background: '#000000',
      color1: '#ff0000',
      color2: '#00ff00'
    }

    const result = ThemeColorsSchema.parse(input)

    expect(result.accent).toBe('#ff0000')
    expect(result.foreground).toBe('#ffffff')
    expect(result.background).toBe('#000000')
  })

  it('applies defaults for empty object', () => {
    const result = ThemeColorsSchema.parse({})

    expect(result.accent).toBe('#89b4fa')
    expect(result.foreground).toBe('#cdd6f4')
    expect(result.background).toBe('#1e1e2e')
    expect(result.color1).toBe('#f38ba8')
    expect(result.color2).toBe('#a6e3a1')
  })

  it('applies defaults for partial theme', () => {
    const input = {
      accent: '#custom',
    }

    const result = ThemeColorsSchema.parse(input)

    expect(result.accent).toBe('#custom')
    expect(result.foreground).toBe('#cdd6f4') // default
  })

  it('rejects non-string color values', () => {
    expect(() => {
      ThemeColorsSchema.parse({
        accent: 123
      })
    }).toThrow()
  })
})

describe('DEFAULT_WATCH_PATHS', () => {
  it('contains expected config paths', () => {
    expect(DEFAULT_WATCH_PATHS).toContain('~/.config/hypr')
    expect(DEFAULT_WATCH_PATHS).toContain('~/.config/nvim')
    expect(DEFAULT_WATCH_PATHS).toContain('~/.zshrc')
  })

  it('contains omarchy paths', () => {
    expect(DEFAULT_WATCH_PATHS).toContain('~/.config/omarchy')
    expect(DEFAULT_WATCH_PATHS).toContain('~/.local/share/omarchy')
  })
})

describe('DEFAULT_IGNORE_PATTERNS', () => {
  it('contains common ignore patterns', () => {
    expect(DEFAULT_IGNORE_PATTERNS).toContain('*.log')
    expect(DEFAULT_IGNORE_PATTERNS).toContain('node_modules')
    expect(DEFAULT_IGNORE_PATTERNS).toContain('.git')
  })
})

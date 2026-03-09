import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getDefaultConfig,
  getDefaultTheme,
  parseConfig,
  stringifyConfig,
  parseTheme,
  getExpandedWatchPaths,
  isValidConfig,
  mergeWithDefaults,
  loadConfig,
  saveConfig,
  getWatchPaths,
  createDefaultConfig,
  clearConfigCache
} from './config.js'
import { HOME } from './paths.js'

// Mock fs modules
vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn()
}))

vi.mock('node:fs', () => ({
  existsSync: vi.fn()
}))

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const mockReadFile = vi.mocked(readFile)
const mockWriteFile = vi.mocked(writeFile)
const mockMkdir = vi.mocked(mkdir)
const mockExistsSync = vi.mocked(existsSync)

describe('getDefaultConfig', () => {
  it('returns config with default watch paths', () => {
    const config = getDefaultConfig()
    expect(config.watch.paths).toContain('~/.config/hypr')
    expect(config.watch.paths).toContain('~/.config/nvim')
  })

  it('returns config with default git settings', () => {
    const config = getDefaultConfig()
    expect(config.git.auto_push).toBe(false)
    expect(config.git.remote).toBe('origin')
    expect(config.git.branch).toBe('main')
  })

  it('returns config with default restore settings', () => {
    const config = getDefaultConfig()
    expect(config.restore.local_first).toBe(true)
  })
})

describe('getDefaultTheme', () => {
  it('returns theme with Catppuccin-like colors', () => {
    const theme = getDefaultTheme()
    expect(theme.accent).toBe('#89b4fa')
    expect(theme.background).toBe('#1e1e2e')
    expect(theme.foreground).toBe('#cdd6f4')
  })

  it('returns all 16 terminal colors', () => {
    const theme = getDefaultTheme()
    for (let i = 0; i <= 15; i++) {
      expect(theme[`color${i}` as keyof typeof theme]).toBeDefined()
    }
  })
})

describe('parseConfig', () => {
  it('parses valid TOML string', () => {
    const toml = `
[watch]
paths = ["~/.config/hypr", "~/.zshrc"]

[git]
auto_push = true
remote = "origin"
branch = "main"
`
    const config = parseConfig(toml)

    expect(config.watch.paths).toEqual(['~/.config/hypr', '~/.zshrc'])
    expect(config.git.auto_push).toBe(true)
  })

  it('returns defaults for empty string', () => {
    const config = parseConfig('')
    expect(config).toEqual(getDefaultConfig())
  })

  it('returns defaults for whitespace-only string', () => {
    const config = parseConfig('   \n\t  ')
    expect(config).toEqual(getDefaultConfig())
  })

  it('returns defaults for invalid TOML', () => {
    const config = parseConfig('this is {{ not valid }} toml [[[')
    expect(config).toEqual(getDefaultConfig())
  })

  it('applies defaults for missing sections', () => {
    const toml = `
[watch]
paths = ["~/.vimrc"]
`
    const config = parseConfig(toml)

    expect(config.watch.paths).toEqual(['~/.vimrc'])
    expect(config.git.auto_push).toBe(false)
    expect(config.restore.local_first).toBe(true)
  })

  it('handles TOML with comments', () => {
    const toml = `
# This is a comment
[watch]
paths = ["~/.config/nvim"] # inline comment

[git]
auto_push = false
`
    const config = parseConfig(toml)
    expect(config.watch.paths).toEqual(['~/.config/nvim'])
  })
})

describe('stringifyConfig', () => {
  it('converts config to TOML string', () => {
    const config = getDefaultConfig()
    const toml = stringifyConfig(config)

    expect(toml).toContain('[watch]')
    expect(toml).toContain('[git]')
    expect(toml).toContain('[restore]')
  })

  it('produces parseable TOML', () => {
    const original = getDefaultConfig()
    const toml = stringifyConfig(original)
    const parsed = parseConfig(toml)

    expect(parsed.git.auto_push).toBe(original.git.auto_push)
    expect(parsed.git.remote).toBe(original.git.remote)
  })
})

describe('parseTheme', () => {
  it('parses valid theme TOML', () => {
    const toml = `
accent = "#ff0000"
foreground = "#ffffff"
background = "#000000"
`
    const theme = parseTheme(toml)

    expect(theme.accent).toBe('#ff0000')
    expect(theme.foreground).toBe('#ffffff')
    expect(theme.background).toBe('#000000')
  })

  it('returns defaults for empty string', () => {
    const theme = parseTheme('')
    expect(theme).toEqual(getDefaultTheme())
  })

  it('returns defaults for invalid TOML', () => {
    const theme = parseTheme('not valid toml {{{{')
    expect(theme).toEqual(getDefaultTheme())
  })

  it('applies defaults for missing colors', () => {
    const toml = 'accent = "#custom"'
    const theme = parseTheme(toml)

    expect(theme.accent).toBe('#custom')
    expect(theme.foreground).toBe('#cdd6f4') // default
  })
})

describe('getExpandedWatchPaths', () => {
  it('expands ~ in all paths', () => {
    const config = getDefaultConfig()
    const expanded = getExpandedWatchPaths(config)

    expanded.forEach(path => {
      expect(path.startsWith('/')).toBe(true)
      expect(path).not.toContain('~')
    })
  })

  it('includes home directory in expanded paths', () => {
    const config = getDefaultConfig()
    const expanded = getExpandedWatchPaths(config)

    expect(expanded.some(p => p.includes(HOME))).toBe(true)
  })

  it('handles custom paths', () => {
    const config = mergeWithDefaults({
      watch: { paths: ['~/.vimrc', '/etc/hosts'] }
    })
    const expanded = getExpandedWatchPaths(config)

    expect(expanded).toContain(`${HOME}/.vimrc`)
    expect(expanded).toContain('/etc/hosts')
  })
})

describe('isValidConfig', () => {
  it('returns true for valid config', () => {
    const config = getDefaultConfig()
    expect(isValidConfig(config)).toBe(true)
  })

  it('returns true for partial config', () => {
    expect(isValidConfig({})).toBe(true)
    expect(isValidConfig({ watch: { paths: [] } })).toBe(true)
  })

  it('returns false for invalid config', () => {
    expect(isValidConfig(null)).toBe(false)
    expect(isValidConfig('string')).toBe(false)
    expect(isValidConfig({ watch: { paths: [123] } })).toBe(false)
  })
})

describe('mergeWithDefaults', () => {
  it('merges partial config with defaults', () => {
    const partial = {
      git: { auto_push: true }
    }
    const merged = mergeWithDefaults(partial)

    expect(merged.git.auto_push).toBe(true)
    expect(merged.git.remote).toBe('origin') // default
    expect(merged.watch.paths.length).toBeGreaterThan(0) // default
  })

  it('returns full defaults for empty object', () => {
    const merged = mergeWithDefaults({})
    expect(merged).toEqual(getDefaultConfig())
  })
})

describe('clearConfigCache', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearConfigCache()
  })

  it('clears the cached config', async () => {
    mockExistsSync.mockReturnValue(false)
    
    // First call caches
    await loadConfig()
    await loadConfig()
    
    // Clear cache
    clearConfigCache()
    
    // Should read from disk again
    await loadConfig()
    
    // existsSync called for first load, then again after cache clear
    expect(mockExistsSync).toHaveBeenCalledTimes(2)
  })
})

describe('loadConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearConfigCache()
  })

  it('returns defaults when config file does not exist', async () => {
    mockExistsSync.mockReturnValue(false)
    
    const config = await loadConfig()
    
    expect(config).toEqual(getDefaultConfig())
    expect(mockReadFile).not.toHaveBeenCalled()
  })

  it('parses config from file when it exists', async () => {
    mockExistsSync.mockReturnValue(true)
    mockReadFile.mockResolvedValue(`
[watch]
paths = ["~/.custom"]

[git]
auto_push = true
`)
    
    const config = await loadConfig()
    
    expect(config.watch.paths).toEqual(['~/.custom'])
    expect(config.git.auto_push).toBe(true)
  })

  it('caches config after first load', async () => {
    mockExistsSync.mockReturnValue(true)
    mockReadFile.mockResolvedValue('[git]\nauto_push = true')
    
    await loadConfig()
    await loadConfig()
    
    expect(mockReadFile).toHaveBeenCalledTimes(1)
  })

  it('returns defaults on read error', async () => {
    mockExistsSync.mockReturnValue(true)
    mockReadFile.mockRejectedValue(new Error('EACCES'))
    
    const config = await loadConfig()
    
    expect(config).toEqual(getDefaultConfig())
  })

  it('returns defaults on parse error', async () => {
    mockExistsSync.mockReturnValue(true)
    mockReadFile.mockResolvedValue('invalid toml {{{')
    
    const config = await loadConfig()
    
    expect(config).toEqual(getDefaultConfig())
  })
})

describe('saveConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearConfigCache()
  })

  it('creates directory if it does not exist', async () => {
    mockExistsSync.mockReturnValue(false)
    mockMkdir.mockResolvedValue(undefined)
    mockWriteFile.mockResolvedValue(undefined)
    
    await saveConfig(getDefaultConfig())
    
    expect(mockMkdir).toHaveBeenCalledWith(expect.any(String), { recursive: true })
  })

  it('does not create directory if it exists', async () => {
    mockExistsSync.mockReturnValue(true)
    mockWriteFile.mockResolvedValue(undefined)
    
    await saveConfig(getDefaultConfig())
    
    expect(mockMkdir).not.toHaveBeenCalled()
  })

  it('writes config to file', async () => {
    mockExistsSync.mockReturnValue(true)
    mockWriteFile.mockResolvedValue(undefined)
    
    const config = getDefaultConfig()
    await saveConfig(config)
    
    expect(mockWriteFile).toHaveBeenCalled()
    const writtenContent = mockWriteFile.mock.calls[0][1] as string
    expect(writtenContent).toContain('[watch]')
    expect(writtenContent).toContain('[git]')
  })

  it('updates the cache', async () => {
    mockExistsSync.mockReturnValue(true)
    mockWriteFile.mockResolvedValue(undefined)
    
    const customConfig = mergeWithDefaults({ git: { auto_push: true } })
    await saveConfig(customConfig)
    
    // loadConfig should return cached value
    const loaded = await loadConfig()
    expect(loaded.git.auto_push).toBe(true)
  })
})

describe('getWatchPaths', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearConfigCache()
  })

  it('returns expanded paths from config', async () => {
    mockExistsSync.mockReturnValue(true)
    mockReadFile.mockResolvedValue(`
[watch]
paths = ["~/.vimrc", "~/.bashrc"]
`)
    
    const paths = await getWatchPaths()
    
    expect(paths).toContain(`${HOME}/.vimrc`)
    expect(paths).toContain(`${HOME}/.bashrc`)
  })

  it('returns default paths when no config', async () => {
    mockExistsSync.mockReturnValue(false)
    
    const paths = await getWatchPaths()
    
    expect(paths.length).toBeGreaterThan(0)
    expect(paths.some(p => p.includes('.config'))).toBe(true)
  })
})

describe('createDefaultConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearConfigCache()
  })

  it('saves default config file', async () => {
    mockExistsSync.mockReturnValue(true)
    mockWriteFile.mockResolvedValue(undefined)
    
    await createDefaultConfig()
    
    expect(mockWriteFile).toHaveBeenCalled()
    const writtenContent = mockWriteFile.mock.calls[0][1] as string
    expect(writtenContent).toContain('[watch]')
    expect(writtenContent).toContain('~/.config/hypr')
  })

  it('includes common omarchy paths', async () => {
    mockExistsSync.mockReturnValue(true)
    mockWriteFile.mockResolvedValue(undefined)
    
    await createDefaultConfig()
    
    const writtenContent = mockWriteFile.mock.calls[0][1] as string
    expect(writtenContent).toContain('~/.config/hypr')
    expect(writtenContent).toContain('~/.config/nvim')
    expect(writtenContent).toContain('~/.config/waybar')
  })
})

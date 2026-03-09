import { describe, it, expect } from 'vitest'
import { 
  HOME, 
  paths, 
  expandPath, 
  collapsePath, 
  getBasename,
  joinPath 
} from './paths.js'

describe('HOME', () => {
  it('is a non-empty string', () => {
    expect(typeof HOME).toBe('string')
    expect(HOME.length).toBeGreaterThan(0)
  })

  it('is an absolute path', () => {
    expect(HOME.startsWith('/')).toBe(true)
  })
})

describe('paths', () => {
  it('has all required paths', () => {
    expect(paths.home).toBe(HOME)
    expect(paths.chezmoiDir).toContain('.local/share/chezmoi')
    expect(paths.chezmoiConfig).toContain('.config/chezmoi')
    expect(paths.dotbackConfig).toContain('.dotbackup.toml')
    expect(paths.themeColors).toContain('colors.toml')
    expect(paths.packagesDir).toContain('packages')
    expect(paths.pacmanList).toContain('pacman.txt')
    expect(paths.aurList).toContain('aur.txt')
  })

  it('all paths are absolute', () => {
    Object.values(paths).forEach(p => {
      expect(p.startsWith('/')).toBe(true)
    })
  })
})

describe('expandPath', () => {
  it('expands ~/path to home directory', () => {
    expect(expandPath('~/.config/nvim')).toBe(`${HOME}/.config/nvim`)
  })

  it('expands standalone ~', () => {
    expect(expandPath('~')).toBe(HOME)
  })

  it('leaves absolute paths unchanged', () => {
    expect(expandPath('/etc/hosts')).toBe('/etc/hosts')
  })

  it('leaves relative paths unchanged', () => {
    expect(expandPath('./relative/path')).toBe('./relative/path')
    expect(expandPath('relative/path')).toBe('relative/path')
  })

  it('handles empty string', () => {
    expect(expandPath('')).toBe('')
  })

  it('does not expand ~ in middle of path', () => {
    expect(expandPath('/some/~/path')).toBe('/some/~/path')
  })

  it('handles path with spaces', () => {
    expect(expandPath('~/my folder/file')).toBe(`${HOME}/my folder/file`)
  })

  it('handles just ~/ with nothing after', () => {
    expect(expandPath('~/')).toBe(HOME)
  })
})

describe('collapsePath', () => {
  it('collapses home directory to ~', () => {
    expect(collapsePath(`${HOME}/.config/nvim`)).toBe('~/.config/nvim')
  })

  it('collapses exact home path to ~', () => {
    expect(collapsePath(HOME)).toBe('~')
  })

  it('leaves non-home paths unchanged', () => {
    expect(collapsePath('/etc/hosts')).toBe('/etc/hosts')
    expect(collapsePath('/tmp/file')).toBe('/tmp/file')
  })

  it('handles empty string', () => {
    expect(collapsePath('')).toBe('')
  })

  it('does not collapse paths that start similarly but are not under home', () => {
    // e.g., /home/ryansmith when HOME is /home/ryan
    const similarPath = `${HOME}smith/file`
    expect(collapsePath(similarPath)).toBe(similarPath)
  })

  it('handles paths with trailing slash under home', () => {
    expect(collapsePath(`${HOME}/config/`)).toBe('~/config/')
  })
})

describe('getBasename', () => {
  it('returns last component of path', () => {
    expect(getBasename('/home/user/.config/nvim')).toBe('nvim')
    expect(getBasename('~/.config/hypr')).toBe('hypr')
  })

  it('handles paths without slashes', () => {
    expect(getBasename('filename')).toBe('filename')
  })

  it('handles empty string', () => {
    expect(getBasename('')).toBe('')
  })

  it('handles root path', () => {
    expect(getBasename('/')).toBe('/')
  })

  it('handles trailing slashes', () => {
    expect(getBasename('/path/to/dir/')).toBe('dir')
  })
})

describe('joinPath', () => {
  it('joins path segments', () => {
    expect(joinPath('/home', 'user', 'file')).toBe('/home/user/file')
  })

  it('expands ~ in first segment', () => {
    expect(joinPath('~', '.config', 'nvim')).toBe(`${HOME}/.config/nvim`)
    expect(joinPath('~/.config', 'nvim')).toBe(`${HOME}/.config/nvim`)
  })

  it('handles empty array', () => {
    expect(joinPath()).toBe('')
  })

  it('handles single segment', () => {
    expect(joinPath('~/.config')).toBe(`${HOME}/.config`)
    expect(joinPath('/etc')).toBe('/etc')
  })
})

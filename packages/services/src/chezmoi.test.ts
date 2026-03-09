import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock execa and fs
vi.mock('execa', () => ({
  execa: vi.fn(),
  ExecaError: class ExecaError extends Error {
    exitCode: number
    stdout: string
    constructor(message: string, exitCode: number, stdout = '') {
      super(message)
      this.exitCode = exitCode
      this.stdout = stdout
    }
  }
}))

vi.mock('node:fs', () => ({
  existsSync: vi.fn()
}))

import { execa, ExecaError } from 'execa'
import { existsSync } from 'node:fs'
import {
  isChezmoiInstalled,
  isChezmoiInitialized,
  initChezmoi,
  getSourcePath,
  getDiff,
  countDiffFiles,
  addPath,
  getManagedPaths,
  checkPathStatuses,
  getVersion
} from './chezmoi.js'

const mockExeca = vi.mocked(execa)
const mockExistsSync = vi.mocked(existsSync)

describe('chezmoi service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('isChezmoiInstalled', () => {
    it('returns true when chezmoi is available', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'chezmoi version 2.40.0', stderr: '', exitCode: 0 } as any)
      
      expect(await isChezmoiInstalled()).toBe(true)
    })

    it('returns false when chezmoi is not found', async () => {
      mockExeca.mockRejectedValueOnce(new Error('Command not found'))
      
      expect(await isChezmoiInstalled()).toBe(false)
    })
  })

  describe('isChezmoiInitialized', () => {
    it('returns true when chezmoi dir and .git exist', () => {
      mockExistsSync.mockReturnValue(true)
      
      expect(isChezmoiInitialized()).toBe(true)
    })

    it('returns false when chezmoi dir does not exist', () => {
      mockExistsSync.mockReturnValueOnce(false)
      
      expect(isChezmoiInitialized()).toBe(false)
    })

    it('returns false when .git does not exist', () => {
      mockExistsSync.mockReturnValueOnce(true).mockReturnValueOnce(false)
      
      expect(isChezmoiInitialized()).toBe(false)
    })
  })

  describe('initChezmoi', () => {
    it('initializes with repo URL', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await initChezmoi('https://github.com/user/dotfiles.git')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'chezmoi',
        ['init', 'https://github.com/user/dotfiles.git']
      )
    })
  })

  describe('getSourcePath', () => {
    it('returns source path when file is tracked', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: '/home/user/.local/share/chezmoi/dot_config/nvim\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const result = await getSourcePath('/home/user/.config/nvim')
      
      expect(result).toBe('/home/user/.local/share/chezmoi/dot_config/nvim')
    })

    it('returns null when file is not tracked', async () => {
      mockExeca.mockRejectedValueOnce(new Error('not in source state'))
      
      const result = await getSourcePath('/home/user/.config/unknown')
      
      expect(result).toBeNull()
    })
  })

  describe('getDiff', () => {
    it('returns diff output', async () => {
      const diffOutput = 'diff --git a/file b/file\n--- a/file\n+++ b/file'
      mockExeca.mockResolvedValueOnce({ stdout: diffOutput, stderr: '', exitCode: 0 } as any)
      
      const result = await getDiff('/home/user/.config/nvim')
      
      expect(result).toBe(diffOutput)
    })

    it('returns empty string when no changes (exit code 1)', async () => {
      const error = new ExecaError('exit code 1', 1, '')
      mockExeca.mockRejectedValueOnce(error)
      
      const result = await getDiff()
      
      expect(result).toBe('')
    })

    it('rethrows other errors', async () => {
      const error = new Error('Something went wrong')
      mockExeca.mockRejectedValueOnce(error)
      
      await expect(getDiff()).rejects.toThrow('Something went wrong')
    })
  })

  describe('countDiffFiles', () => {
    it('counts diff headers correctly', () => {
      const diff = `
diff --git a/file1 b/file1
--- a/file1
+++ b/file1
@@ -1 +1 @@
-old
+new
diff --git a/file2 b/file2
--- a/file2
+++ b/file2
@@ -1 +1 @@
-old2
+new2
`
      expect(countDiffFiles(diff)).toBe(2)
    })

    it('returns 0 for empty diff', () => {
      expect(countDiffFiles('')).toBe(0)
    })

    it('returns 0 for no matches', () => {
      expect(countDiffFiles('no diff content here')).toBe(0)
    })
  })

  describe('addPath', () => {
    it('adds path without encryption', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await addPath('/home/user/.config/nvim')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'chezmoi',
        ['add', '/home/user/.config/nvim']
      )
    })

    it('adds path with encryption', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await addPath('/home/user/.ssh/id_rsa', true)
      
      expect(mockExeca).toHaveBeenCalledWith(
        'chezmoi',
        ['add', '--encrypt', '/home/user/.ssh/id_rsa']
      )
    })
  })

  describe('getManagedPaths', () => {
    it('returns list of managed paths', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: '.bashrc\n.config/nvim/init.lua\n.zshrc\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const paths = await getManagedPaths()
      
      expect(paths).toEqual(['.bashrc', '.config/nvim/init.lua', '.zshrc'])
    })

    it('returns empty array on error', async () => {
      mockExeca.mockRejectedValueOnce(new Error('chezmoi not initialized'))
      
      const paths = await getManagedPaths()
      
      expect(paths).toEqual([])
    })
  })

  describe('checkPathStatuses', () => {
    it('returns missing status when path does not exist', async () => {
      mockExistsSync.mockReturnValue(false)
      
      const statuses = await checkPathStatuses(['/home/user/.config/missing'])
      
      expect(statuses[0].status).toBe('missing')
      expect(statuses[0].exists).toBe(false)
    })

    it('returns untracked status when path exists but not tracked', async () => {
      mockExistsSync.mockReturnValue(true)
      mockExeca.mockRejectedValueOnce(new Error('not tracked')) // getSourcePath
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any) // getDiff
      
      const statuses = await checkPathStatuses(['/home/user/.config/untracked'])
      
      expect(statuses[0].status).toBe('untracked')
      expect(statuses[0].tracked).toBe(false)
    })

    it('returns modified status when path has changes', async () => {
      mockExistsSync.mockReturnValue(true)
      mockExeca.mockResolvedValueOnce({ stdout: '/source/path', stderr: '', exitCode: 0 } as any) // getSourcePath
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'diff --git a/file b/file\ndiff --git a/file2 b/file2', 
        stderr: '', 
        exitCode: 0 
      } as any) // getDiff
      
      const statuses = await checkPathStatuses(['/home/user/.config/modified'])
      
      expect(statuses[0].status).toBe('modified')
      expect(statuses[0].modifiedFiles).toBe(2)
    })

    it('returns synced status when tracked with no changes', async () => {
      mockExistsSync.mockReturnValue(true)
      mockExeca.mockResolvedValueOnce({ stdout: '/source/path', stderr: '', exitCode: 0 } as any) // getSourcePath
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any) // getDiff
      
      const statuses = await checkPathStatuses(['/home/user/.config/synced'])
      
      expect(statuses[0].status).toBe('synced')
      expect(statuses[0].tracked).toBe(true)
      expect(statuses[0].modifiedFiles).toBe(0)
    })
  })

  describe('getVersion', () => {
    it('extracts version number', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'chezmoi version 2.40.3, commit abc123', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const version = await getVersion()
      
      expect(version).toBe('2.40.3')
    })

    it('returns unknown when version not found', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'some other output', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const version = await getVersion()
      
      expect(version).toBe('unknown')
    })
  })
})

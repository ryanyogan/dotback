import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock execa before importing the module
vi.mock('execa', () => ({
  execa: vi.fn()
}))

import { execa } from 'execa'
import {
  isGitInstalled,
  getStatus,
  hasChanges,
  commit,
  push,
  getLog,
  getCurrentBranch,
  hasRemote,
  getRemoteUrl,
  setRemoteUrl
} from './git.js'

const mockExeca = vi.mocked(execa)

describe('git service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('isGitInstalled', () => {
    it('returns true when git is available', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'git version 2.43.0', stderr: '', exitCode: 0 } as any)
      
      expect(await isGitInstalled()).toBe(true)
    })

    it('returns false when git is not found', async () => {
      mockExeca.mockRejectedValueOnce(new Error('Command not found'))
      
      expect(await isGitInstalled()).toBe(false)
    })
  })

  describe('getStatus', () => {
    it('returns git status output', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: ' M src/file.ts\n?? new.ts', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const status = await getStatus()
      
      expect(status).toBe(' M src/file.ts\n?? new.ts')
    })
  })

  describe('hasChanges', () => {
    it('returns true when there are uncommitted changes', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: ' M src/file.ts\n?? new.ts', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      expect(await hasChanges()).toBe(true)
    })

    it('returns false when working tree is clean', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: '', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      expect(await hasChanges()).toBe(false)
    })

    it('returns false for whitespace-only output', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: '   \n  ', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      expect(await hasChanges()).toBe(false)
    })
  })

  describe('commit', () => {
    it('commits with provided message', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: '[main abc123] Test commit', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const result = await commit('Test commit')
      
      expect(result).toContain('Test commit')
      expect(mockExeca).toHaveBeenCalledWith(
        'git',
        ['commit', '-m', 'Test commit'],
        expect.any(Object)
      )
    })

    it('throws on commit failure', async () => {
      const error = new Error('nothing to commit')
      mockExeca.mockRejectedValueOnce(error)
      
      await expect(commit('Test')).rejects.toThrow('nothing to commit')
    })
  })

  describe('push', () => {
    it('pushes to origin main by default', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await push()
      
      expect(mockExeca).toHaveBeenCalledWith(
        'git',
        ['push', 'origin', 'main'],
        expect.any(Object)
      )
    })

    it('pushes to specified remote and branch', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await push('upstream', 'develop')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'git',
        ['push', 'upstream', 'develop'],
        expect.any(Object)
      )
    })

    it('throws on authentication failure', async () => {
      mockExeca.mockRejectedValueOnce(new Error('fatal: Authentication failed'))
      
      await expect(push()).rejects.toThrow('Authentication failed')
    })
  })

  describe('getLog', () => {
    it('parses git log output correctly', async () => {
      const logOutput = [
        'abc123full|abc|Initial commit|2024-01-15T10:30:00Z|John Doe',
        'def456full|def|Add feature|2024-01-16T14:20:00Z|Jane Smith'
      ].join('\n')
      
      mockExeca.mockResolvedValueOnce({ stdout: logOutput, stderr: '', exitCode: 0 } as any)
      
      const commits = await getLog(2)
      
      expect(commits).toHaveLength(2)
      expect(commits[0]).toEqual({
        hash: 'abc123full',
        shortHash: 'abc',
        message: 'Initial commit',
        date: new Date('2024-01-15T10:30:00Z'),
        author: 'John Doe'
      })
      expect(commits[1]).toEqual({
        hash: 'def456full',
        shortHash: 'def',
        message: 'Add feature',
        date: new Date('2024-01-16T14:20:00Z'),
        author: 'Jane Smith'
      })
    })

    it('returns empty array for empty repository', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const commits = await getLog()
      
      expect(commits).toEqual([])
    })

    it('passes path argument for file-specific log', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await getLog(10, 'src/file.ts')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'git',
        expect.arrayContaining(['--follow', '--', 'src/file.ts']),
        expect.any(Object)
      )
    })
  })

  describe('getCurrentBranch', () => {
    it('returns current branch name', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'main\n', stderr: '', exitCode: 0 } as any)
      
      const branch = await getCurrentBranch()
      
      expect(branch).toBe('main')
    })

    it('trims whitespace from branch name', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '  feature/test  \n', stderr: '', exitCode: 0 } as any)
      
      const branch = await getCurrentBranch()
      
      expect(branch).toBe('feature/test')
    })
  })

  describe('hasRemote', () => {
    it('returns true when remote exists', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'https://github.com/user/repo.git', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      expect(await hasRemote()).toBe(true)
    })

    it('returns false when remote does not exist', async () => {
      mockExeca.mockRejectedValueOnce(new Error('No such remote'))
      
      expect(await hasRemote()).toBe(false)
    })

    it('checks specified remote name', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'url', stderr: '', exitCode: 0 } as any)
      
      await hasRemote('upstream')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'git',
        ['remote', 'get-url', 'upstream'],
        expect.any(Object)
      )
    })
  })

  describe('getRemoteUrl', () => {
    it('returns remote URL when configured', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'https://github.com/user/repo.git\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const url = await getRemoteUrl()
      
      expect(url).toBe('https://github.com/user/repo.git')
    })

    it('returns null when remote not configured', async () => {
      mockExeca.mockRejectedValueOnce(new Error('No such remote'))
      
      const url = await getRemoteUrl()
      
      expect(url).toBeNull()
    })
  })

  describe('setRemoteUrl', () => {
    it('adds remote when it does not exist', async () => {
      // hasRemote check
      mockExeca.mockRejectedValueOnce(new Error('No such remote'))
      // remote add
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await setRemoteUrl('https://github.com/user/repo.git')
      
      expect(mockExeca).toHaveBeenLastCalledWith(
        'git',
        ['remote', 'add', 'origin', 'https://github.com/user/repo.git'],
        expect.any(Object)
      )
    })

    it('updates remote when it exists', async () => {
      // hasRemote check
      mockExeca.mockResolvedValueOnce({ stdout: 'old-url', stderr: '', exitCode: 0 } as any)
      // remote set-url
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await setRemoteUrl('https://github.com/user/new-repo.git')
      
      expect(mockExeca).toHaveBeenLastCalledWith(
        'git',
        ['remote', 'set-url', 'origin', 'https://github.com/user/new-repo.git'],
        expect.any(Object)
      )
    })
  })

  describe('stageAll', () => {
    it('stages all changes', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { stageAll } = await import('./git.js')
      await stageAll()
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['add', '-A'], expect.any(Object))
    })
  })

  describe('stagePaths', () => {
    it('stages specific paths', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { stagePaths } = await import('./git.js')
      await stagePaths(['file1.ts', 'file2.ts'])
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['add', 'file1.ts', 'file2.ts'], expect.any(Object))
    })
  })

  describe('pull', () => {
    it('fetches and pulls from remote', async () => {
      mockExeca.mockResolvedValue({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { pull } = await import('./git.js')
      await pull()
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['fetch', 'origin'], expect.any(Object))
      expect(mockExeca).toHaveBeenCalledWith('git', ['pull', 'origin', 'main'], expect.any(Object))
    })
  })

  describe('getDiffBetween', () => {
    it('gets diff between commits', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'diff content', stderr: '', exitCode: 0 } as any)
      
      const { getDiffBetween } = await import('./git.js')
      const diff = await getDiffBetween('abc123', 'HEAD')
      
      expect(diff).toBe('diff content')
      expect(mockExeca).toHaveBeenCalledWith('git', ['diff', 'abc123..HEAD'], expect.any(Object))
    })

    it('includes path when provided', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { getDiffBetween } = await import('./git.js')
      await getDiffBetween('abc123', 'HEAD', 'file.ts')
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['diff', 'abc123..HEAD', '--', 'file.ts'], expect.any(Object))
    })
  })

  describe('checkoutFile', () => {
    it('checks out file from commit', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { checkoutFile } = await import('./git.js')
      await checkoutFile('abc123', 'file.ts')
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['checkout', 'abc123', '--', 'file.ts'], expect.any(Object))
    })
  })

  describe('checkoutAll', () => {
    it('checks out all files from commit', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { checkoutAll } = await import('./git.js')
      await checkoutAll('abc123')
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['checkout', 'abc123', '--', '.'], expect.any(Object))
    })
  })

  describe('revertLast', () => {
    it('reverts last commit', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { revertLast } = await import('./git.js')
      await revertLast()
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['revert', '--no-commit', 'HEAD'], expect.any(Object))
    })
  })

  describe('initRepo', () => {
    it('initializes git repository', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { initRepo } = await import('./git.js')
      await initRepo()
      
      expect(mockExeca).toHaveBeenCalledWith('git', ['init'], expect.any(Object))
    })
  })
})

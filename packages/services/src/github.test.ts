import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('execa', () => ({
  execa: vi.fn()
}))

import { execa } from 'execa'
import {
  isGhInstalled,
  isGhAuthenticated,
  getGhUsername,
  repoExists,
  createRepo,
  getRepoCloneUrl,
  listRepos
} from './github.js'

const mockExeca = vi.mocked(execa)

describe('github service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('isGhInstalled', () => {
    it('returns true when gh is available', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'gh version 2.40.0', stderr: '', exitCode: 0 } as any)
      
      expect(await isGhInstalled()).toBe(true)
    })

    it('returns false when gh is not found', async () => {
      mockExeca.mockRejectedValueOnce(new Error('Command not found'))
      
      expect(await isGhInstalled()).toBe(false)
    })
  })

  describe('isGhAuthenticated', () => {
    it('returns true when authenticated', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'Logged in as user', stderr: '', exitCode: 0 } as any)
      
      expect(await isGhAuthenticated()).toBe(true)
    })

    it('returns false when not authenticated', async () => {
      mockExeca.mockRejectedValueOnce(new Error('not logged in'))
      
      expect(await isGhAuthenticated()).toBe(false)
    })
  })

  describe('getGhUsername', () => {
    it('returns username when authenticated', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'testuser\n', stderr: '', exitCode: 0 } as any)
      
      const username = await getGhUsername()
      
      expect(username).toBe('testuser')
    })

    it('returns null when not authenticated', async () => {
      mockExeca.mockRejectedValueOnce(new Error('not logged in'))
      
      const username = await getGhUsername()
      
      expect(username).toBeNull()
    })
  })

  describe('repoExists', () => {
    it('returns true when repo exists', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'repo info', stderr: '', exitCode: 0 } as any)
      
      expect(await repoExists('owner', 'repo')).toBe(true)
    })

    it('returns false when repo does not exist', async () => {
      mockExeca.mockRejectedValueOnce(new Error('not found'))
      
      expect(await repoExists('owner', 'nonexistent')).toBe(false)
    })

    it('calls gh with correct repo path', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      await repoExists('myuser', 'myrepo')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        ['repo', 'view', 'myuser/myrepo']
      )
    })
  })

  describe('createRepo', () => {
    it('creates private repo by default', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'https://github.com/user/newrepo created', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const url = await createRepo('newrepo')
      
      expect(url).toBe('https://github.com/user/newrepo')
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        expect.arrayContaining(['--private'])
      )
    })

    it('adds description when provided', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'https://github.com/user/repo', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      await createRepo('repo', { description: 'My dotfiles' })
      
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        expect.arrayContaining(['--description', 'My dotfiles'])
      )
    })

    it('returns fallback URL when not found in output', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'Created repo successfully', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const url = await createRepo('fallback')
      
      expect(url).toBe('https://github.com/fallback')
    })
  })

  describe('getRepoCloneUrl', () => {
    it('gets HTTPS URL by default', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'https://github.com/user/repo.git\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const url = await getRepoCloneUrl('user', 'repo')
      
      expect(url).toBe('https://github.com/user/repo.git')
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        ['repo', 'view', 'user/repo', '--json', 'url', '--jq', '.url']
      )
    })

    it('gets SSH URL when requested', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'git@github.com:user/repo.git\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const url = await getRepoCloneUrl('user', 'repo', true)
      
      expect(url).toBe('git@github.com:user/repo.git')
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        ['repo', 'view', 'user/repo', '--json', 'sshUrl', '--jq', '.sshUrl']
      )
    })
  })

  describe('listRepos', () => {
    it('lists and transforms repositories', async () => {
      const repoData = [
        { name: 'repo1', description: 'First repo', isPrivate: true },
        { name: 'repo2', description: null, isPrivate: false }
      ]
      mockExeca.mockResolvedValueOnce({ 
        stdout: JSON.stringify(repoData), 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const repos = await listRepos()
      
      expect(repos).toEqual([
        { name: 'repo1', description: 'First repo', private: true },
        { name: 'repo2', description: '', private: false }
      ])
    })

    it('passes limit parameter', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: '[]', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      await listRepos(50)
      
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        expect.arrayContaining(['--limit', '50'])
      )
    })
  })

  describe('ghLogin', () => {
    it('calls gh auth login with web flag', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { ghLogin } = await import('./github.js')
      await ghLogin()
      
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        ['auth', 'login', '--web'],
        { stdio: 'inherit' }
      )
    })
  })

  describe('cloneRepo', () => {
    it('clones repository to target directory', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { cloneRepo } = await import('./github.js')
      await cloneRepo('https://github.com/user/repo.git', '/path/to/target')
      
      expect(mockExeca).toHaveBeenCalledWith(
        'gh',
        ['repo', 'clone', 'https://github.com/user/repo.git', '/path/to/target']
      )
    })
  })
})

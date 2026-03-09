import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('execa', () => ({
  execa: vi.fn()
}))

vi.mock('node:fs', () => ({
  existsSync: vi.fn()
}))

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn()
}))

import { execa } from 'execa'
import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import {
  isPacmanAvailable,
  isYayAvailable,
  getNativePackages,
  getAurPackages,
  generatePackageLists,
  readPackageLists,
  comparePackages
} from './packages.js'

const mockExeca = vi.mocked(execa)
const mockExistsSync = vi.mocked(existsSync)
const mockReadFile = vi.mocked(readFile)
const mockWriteFile = vi.mocked(writeFile)
const mockMkdir = vi.mocked(mkdir)

describe('packages service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('isPacmanAvailable', () => {
    it('returns true when pacman is available', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'Pacman v6.0.0', stderr: '', exitCode: 0 } as any)
      
      expect(await isPacmanAvailable()).toBe(true)
    })

    it('returns false when pacman is not found', async () => {
      mockExeca.mockRejectedValueOnce(new Error('Command not found'))
      
      expect(await isPacmanAvailable()).toBe(false)
    })
  })

  describe('isYayAvailable', () => {
    it('returns true when yay is available', async () => {
      mockExeca.mockResolvedValueOnce({ stdout: 'yay v12.0.0', stderr: '', exitCode: 0 } as any)
      
      expect(await isYayAvailable()).toBe(true)
    })

    it('returns false when yay is not found', async () => {
      mockExeca.mockRejectedValueOnce(new Error('Command not found'))
      
      expect(await isYayAvailable()).toBe(false)
    })
  })

  describe('getNativePackages', () => {
    it('returns list of native packages', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'base\nlinux\nvim\ngit\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const packages = await getNativePackages()
      
      expect(packages).toEqual(['base', 'linux', 'vim', 'git'])
    })

    it('returns empty array on error', async () => {
      mockExeca.mockRejectedValueOnce(new Error('pacman not found'))
      
      const packages = await getNativePackages()
      
      expect(packages).toEqual([])
    })

    it('filters empty lines', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'pkg1\n\npkg2\n\n\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const packages = await getNativePackages()
      
      expect(packages).toEqual(['pkg1', 'pkg2'])
    })
  })

  describe('getAurPackages', () => {
    it('returns list of AUR packages', async () => {
      mockExeca.mockResolvedValueOnce({ 
        stdout: 'yay\nparu\n', 
        stderr: '', 
        exitCode: 0 
      } as any)
      
      const packages = await getAurPackages()
      
      expect(packages).toEqual(['yay', 'paru'])
    })

    it('returns empty array on error', async () => {
      mockExeca.mockRejectedValueOnce(new Error('pacman not found'))
      
      const packages = await getAurPackages()
      
      expect(packages).toEqual([])
    })
  })

  describe('generatePackageLists', () => {
    it('creates directory if it does not exist', async () => {
      mockExistsSync.mockReturnValue(false)
      mockExeca.mockResolvedValue({ stdout: 'pkg1\npkg2', stderr: '', exitCode: 0 } as any)
      mockMkdir.mockResolvedValue(undefined)
      mockWriteFile.mockResolvedValue(undefined)
      
      await generatePackageLists()
      
      expect(mockMkdir).toHaveBeenCalled()
    })

    it('writes package lists and returns counts', async () => {
      mockExistsSync.mockReturnValue(true)
      mockExeca
        .mockResolvedValueOnce({ stdout: 'pkg1\npkg2\npkg3', stderr: '', exitCode: 0 } as any)
        .mockResolvedValueOnce({ stdout: 'aur1\naur2', stderr: '', exitCode: 0 } as any)
      mockWriteFile.mockResolvedValue(undefined)
      
      const counts = await generatePackageLists()
      
      expect(counts).toEqual({ pacman: 3, aur: 2 })
      expect(mockWriteFile).toHaveBeenCalledTimes(2)
    })
  })

  describe('readPackageLists', () => {
    it('reads existing package lists', async () => {
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('pkg1\npkg2\npkg3\n')
        .mockResolvedValueOnce('aur1\naur2\n')
      
      const lists = await readPackageLists()
      
      expect(lists.pacman).toEqual(['pkg1', 'pkg2', 'pkg3'])
      expect(lists.aur).toEqual(['aur1', 'aur2'])
    })

    it('returns empty arrays when files do not exist', async () => {
      mockExistsSync.mockReturnValue(false)
      
      const lists = await readPackageLists()
      
      expect(lists).toEqual({ pacman: [], aur: [] })
    })

    it('handles read errors gracefully', async () => {
      mockExistsSync.mockReturnValue(true)
      mockReadFile.mockRejectedValue(new Error('Read error'))
      
      const lists = await readPackageLists()
      
      expect(lists).toEqual({ pacman: [], aur: [] })
    })
  })

  describe('comparePackages', () => {
    it('detects added packages', async () => {
      // Current packages
      mockExeca
        .mockResolvedValueOnce({ stdout: 'pkg1\npkg2\npkg3', stderr: '', exitCode: 0 } as any)
        .mockResolvedValueOnce({ stdout: 'aur1\naur2', stderr: '', exitCode: 0 } as any)
      
      // Saved packages
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('pkg1\npkg2\n')
        .mockResolvedValueOnce('aur1\n')
      
      const comparison = await comparePackages()
      
      expect(comparison.added.pacman).toEqual(['pkg3'])
      expect(comparison.added.aur).toEqual(['aur2'])
    })

    it('detects removed packages', async () => {
      // Current packages
      mockExeca
        .mockResolvedValueOnce({ stdout: 'pkg1', stderr: '', exitCode: 0 } as any)
        .mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      // Saved packages
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('pkg1\npkg2\npkg3\n')
        .mockResolvedValueOnce('aur1\naur2\n')
      
      const comparison = await comparePackages()
      
      expect(comparison.removed.pacman).toEqual(['pkg2', 'pkg3'])
      expect(comparison.removed.aur).toEqual(['aur1', 'aur2'])
    })

    it('handles no changes', async () => {
      mockExeca
        .mockResolvedValueOnce({ stdout: 'pkg1\npkg2', stderr: '', exitCode: 0 } as any)
        .mockResolvedValueOnce({ stdout: 'aur1', stderr: '', exitCode: 0 } as any)
      
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('pkg1\npkg2\n')
        .mockResolvedValueOnce('aur1\n')
      
      const comparison = await comparePackages()
      
      expect(comparison.added.pacman).toEqual([])
      expect(comparison.added.aur).toEqual([])
      expect(comparison.removed.pacman).toEqual([])
      expect(comparison.removed.aur).toEqual([])
    })
  })

  describe('installFromLists', () => {
    it('installs pacman packages when flag is set', async () => {
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('pkg1\npkg2\n')
        .mockResolvedValueOnce('')
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { installFromLists } = await import('./packages.js')
      const onProgress = vi.fn()
      await installFromLists({ pacman: true, onProgress })
      
      expect(onProgress).toHaveBeenCalledWith(expect.stringContaining('2 native packages'))
      expect(mockExeca).toHaveBeenCalledWith(
        'sudo',
        ['pacman', '-S', '--needed', '--noconfirm', 'pkg1', 'pkg2']
      )
    })

    it('installs AUR packages when yay is available', async () => {
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('')
        .mockResolvedValueOnce('aur1\naur2\n')
      // isYayAvailable check
      mockExeca.mockResolvedValueOnce({ stdout: 'yay version', stderr: '', exitCode: 0 } as any)
      // yay install
      mockExeca.mockResolvedValueOnce({ stdout: '', stderr: '', exitCode: 0 } as any)
      
      const { installFromLists } = await import('./packages.js')
      await installFromLists({ aur: true })
      
      expect(mockExeca).toHaveBeenCalledWith(
        'yay',
        ['-S', '--needed', '--noconfirm', 'aur1', 'aur2']
      )
    })

    it('throws when yay is not available for AUR packages', async () => {
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('')
        .mockResolvedValueOnce('aur1\n')
      // isYayAvailable check fails
      mockExeca.mockRejectedValueOnce(new Error('yay not found'))
      
      const { installFromLists } = await import('./packages.js')
      
      await expect(installFromLists({ aur: true })).rejects.toThrow('yay is not installed')
    })

    it('skips empty package lists', async () => {
      mockExistsSync.mockReturnValue(true)
      mockReadFile
        .mockResolvedValueOnce('')
        .mockResolvedValueOnce('')
      
      const { installFromLists } = await import('./packages.js')
      await installFromLists({ pacman: true, aur: true })
      
      // No execa calls for installing since lists are empty
      expect(mockExeca).not.toHaveBeenCalled()
    })
  })
})

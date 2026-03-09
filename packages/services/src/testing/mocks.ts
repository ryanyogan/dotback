import { vi } from 'vitest'

interface ExecaResult {
  stdout: string
  stderr: string
  exitCode: number
}

interface ExecaErrorLike extends Error {
  exitCode: number
  stdout: string
  stderr: string
}

// Store mock responses by command pattern
const mockResponses = new Map<string, ExecaResult | ExecaErrorLike>()

/**
 * Mock execa function that returns configured responses
 */
export const mockExeca = vi.fn(async (command: string | TemplateStringsArray, args?: string[]): Promise<ExecaResult> => {
  // Handle template literal calls: execa`command`
  const cmdString = typeof command === 'string' 
    ? (args ? `${command} ${args.join(' ')}` : command)
    : String(command.raw ? command.raw.join('') : command).trim()

  // Check for registered mock response
  for (const [pattern, response] of mockResponses) {
    if (cmdString.includes(pattern)) {
      if (response instanceof Error) {
        throw response
      }
      return response
    }
  }

  // Default response
  return { stdout: '', stderr: '', exitCode: 0 }
})

// Make it callable as template literal too
const execaProxy = new Proxy(mockExeca, {
  apply(target, _thisArg, args: [string | TemplateStringsArray, string[] | undefined]) {
    return target(args[0], args[1])
  },
  get(target, prop) {
    if (prop === 'mockClear' || prop === 'mockReset' || prop === 'mockImplementation') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (target as any)[prop].bind(target)
    }
    return target
  }
})

export { execaProxy as execa }

/**
 * Set a mock response for a command pattern
 */
export function setMockResponse(pattern: string, response: Partial<ExecaResult>): void {
  mockResponses.set(pattern, {
    stdout: response.stdout ?? '',
    stderr: response.stderr ?? '',
    exitCode: response.exitCode ?? 0
  })
}

/**
 * Set a mock error for a command pattern
 */
export function setMockError(pattern: string, exitCode: number, stdout = '', stderr = ''): void {
  const error = new Error(`Command failed: ${pattern}`) as ExecaErrorLike
  error.exitCode = exitCode
  error.stdout = stdout
  error.stderr = stderr
  mockResponses.set(pattern, error)
}

/**
 * Clear all mock responses
 */
export function resetMocks(): void {
  mockResponses.clear()
  mockExeca.mockClear()
}

/**
 * Get all registered mock patterns
 */
export function getMockPatterns(): string[] {
  return Array.from(mockResponses.keys())
}

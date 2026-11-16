import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

export function assertInteractiveTerminal() {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error('El aprovisionamiento requiere una terminal interactiva.')
  }
}

export async function promptText(question: string) {
  assertInteractiveTerminal()
  const terminal = createInterface({ input: stdin, output: stdout })
  try {
    return (await terminal.question(question)).trim()
  } finally {
    terminal.close()
  }
}

export async function promptHidden(question: string) {
  assertInteractiveTerminal()

  const wasRaw = stdin.isRaw
  stdout.write(question)
  stdin.setRawMode(true)
  stdin.resume()
  stdin.setEncoding('utf8')

  return new Promise<string>((resolve, reject) => {
    let value = ''

    const cleanup = () => {
      stdin.off('data', onData)
      stdin.setRawMode(wasRaw ?? false)
      stdout.write('\n')
    }

    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === '\u0003') {
          cleanup()
          reject(new Error('Operación cancelada.'))
          return
        }

        if (character === '\r' || character === '\n') {
          cleanup()
          resolve(value)
          return
        }

        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('')
          continue
        }

        if (character >= ' ') value += character
      }
    }

    stdin.on('data', onData)
  })
}

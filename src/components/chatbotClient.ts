import { siteConfig } from '../data/siteConfig'

export type ChatMessage = { role: 'assistant' | 'user'; text: string }

export async function sendChatMessage(message: string, history: ChatMessage[]) {
  const endpoint = siteConfig.chatbot.assistantEndpoint
  if (!endpoint) {
    throw new Error('El asistente todavía no está conectado.')
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  })

  if (!response.ok) {
    throw new Error(`El servicio de chat respondió con el estado ${response.status}.`)
  }

  const payload: unknown = await response.json()
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('reply' in payload) ||
    typeof payload.reply !== 'string' ||
    !payload.reply.trim()
  ) {
    throw new Error('El servicio de chat devolvió una respuesta con formato no válido.')
  }

  return payload.reply
}

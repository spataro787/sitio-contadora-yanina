import { useState, type FormEvent } from 'react'
import { Bot, MessageCircle, Send, X } from 'lucide-react'
import { getWhatsAppUrl, siteConfig } from '../data/siteConfig'
import { sendChatMessage, type ChatMessage } from './chatbotClient'

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', text: siteConfig.chatbot.welcomeMessage },
  ])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = input.trim()
    if (!text || isSending) return
    const history = [...messages, { role: 'user' as const, text }]
    setMessages(history)
    setInput('')
    setIsSending(true)
    try {
      const reply = await sendChatMessage(text, history)
      setMessages((current) => [...current, { role: 'assistant', text: reply }])
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: `${detail} Mientras tanto, podés escribirme por WhatsApp.` },
      ])
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 sm:bottom-7 sm:right-7">
      {isOpen && (
        <section className="mb-4 flex h-[min(500px,calc(100dvh-120px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-ink/10 bg-[#fcfbf8] shadow-2xl shadow-ink/20" aria-label="Asistente virtual">
          <header className="flex items-center justify-between bg-ink px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#d9c49a]"><Bot size={19} /></span>
              <div><p className="text-sm font-semibold">Asistente virtual</p><p className="text-[10px] text-white/55">Atención online</p></div>
            </div>
            <button type="button" onClick={() => setIsOpen(false)} className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Cerrar chat"><X size={17} /></button>
          </header>
          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <p className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-5 ${message.role === 'user' ? 'rounded-br-sm bg-ink text-white' : 'rounded-bl-sm bg-[#f0ece4] text-ink'}`}>{message.text}</p>
              </div>
            ))}
            <a className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-gold hover:text-ink" href={getWhatsAppUrl()} target="_blank" rel="noreferrer">Contactar por WhatsApp <MessageCircle size={13} /></a>
          </div>
          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-ink/10 bg-white p-3">
            <label className="sr-only" htmlFor="chat-message">Escribí tu consulta</label>
            <input id="chat-message" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Escribí tu consulta..." className="min-w-0 flex-1 rounded-full bg-[#f5f2ed] px-4 py-3 text-xs text-ink outline-none placeholder:text-muted focus:ring-1 focus:ring-gold" />
            <button type="submit" disabled={!input.trim() || isSending} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-40" aria-label="Enviar mensaje"><Send size={15} /></button>
          </form>
          <p className="bg-white px-4 pb-3 text-[9px] text-muted">Asistente en preparación · No brinda asesoramiento automatizado</p>
        </section>
      )}
      <button type="button" onClick={() => setIsOpen(!isOpen)} className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white shadow-xl shadow-ink/20 transition hover:scale-105 hover:bg-gold" aria-label={isOpen ? 'Cerrar asistente virtual' : 'Abrir asistente virtual'} aria-expanded={isOpen}>
        {isOpen ? <X size={21} /> : <MessageCircle size={22} />}
      </button>
    </div>
  )
}

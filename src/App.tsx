import { About } from './components/About'
import { Analytics } from './components/Analytics'
import { Blog } from './components/Blog'
import { Chatbot } from './components/Chatbot'
import { Clients } from './components/Clients'
import { Contact } from './components/Contact'
import { FAQ } from './components/FAQ'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Services } from './components/Services'
import { WhyChooseMe } from './components/WhyChooseMe'
import { siteConfig } from './data/siteConfig'

export default function App() {
  return (
    <>
      <Analytics />
      <Header />
      <main>
        <Hero />
        <About />
        <Services />
        <Clients />
        <WhyChooseMe />
        <FAQ />
        <Blog />
        <Contact />
      </main>
      <Footer />
      {siteConfig.chatbot.enabled && <Chatbot />}
    </>
  )
}

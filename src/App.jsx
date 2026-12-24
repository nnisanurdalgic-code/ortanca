import { useState } from 'react'
import HydrangeaScene from './components/HydrangeaScene.jsx'
import data from './data/loveLanguages.json'

const phrases = [
  ...data.notes.map((n) => ({ language: n.from, text: n.text, note: true })),
  ...data.languages,
]

export default function App() {
  const [action, setAction] = useState({ type: 'replay', id: 0 })
  const [picked, setPicked] = useState(null)
  const run = (type) => setAction((a) => ({ type, id: a.id + 1 }))

  return (
    <main>
      <HydrangeaScene phrases={phrases} action={action} onPick={setPicked} />
     
      <nav>
        <button onClick={() => run('replay')}>Yeniden oynat</button>
        <button onClick={() => run('scatter')}>Dağıt</button>
      </nav>
      <p className="line" aria-live="polite">
        {picked && (
          <>
            <q dir="auto">{picked.text}</q>
            <span>{picked.note ? picked.language : `${picked.language} dilinde “seni seviyorum”`}</span>
          </>
        )}
      </p>
    </main>
  )
}

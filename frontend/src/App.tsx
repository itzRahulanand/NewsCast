import { useEffect, useState } from 'react'

type ApiStatus = 'checking' | 'online' | 'offline'

export default function App() {
  const [status, setStatus] = useState<ApiStatus>('checking')

  useEffect(() => {
    fetch('/api/v1/health')
      .then((res) => setStatus(res.ok ? 'online' : 'offline'))
      .catch(() => setStatus('offline'))
  }, [])

  return (
    <main>
      <h1>NewsCast</h1>
      <p>Paste a news link. Listen in a minute.</p>
      <p role="status">API: {status}</p>
    </main>
  )
}

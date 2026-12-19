import { useEffect, useState } from 'preact/hooks'

export type Route =
  | { name: 'setlists' }
  | { name: 'setlist'; id: string }
  | { name: 'songs' }
  | { name: 'song'; id: string }
  | { name: 'settings' }
  | { name: 'show'; setlistId: string }

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [head, arg] = parts
  if (head === 'setlist' && arg) return { name: 'setlist', id: arg }
  if (head === 'songs' && !arg) return { name: 'songs' }
  if (head === 'song' && arg) return { name: 'song', id: arg }
  if (head === 'settings' && !arg) return { name: 'settings' }
  if (head === 'show' && arg) return { name: 'show', setlistId: arg }
  return { name: 'setlists' }
}

export function navigate(path: string) {
  location.hash = '#' + path
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  useEffect(() => {
    const on = () => setRoute(parseRoute(location.hash))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

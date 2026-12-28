import type { FakeLink } from './fakeLink'

export const press = (link: FakeLink, notes: number[]) => notes.forEach(n => link.receive([0x90, n, 100]))
export const release = (link: FakeLink, notes: number[]) => notes.forEach(n => link.receive([0x80, n, 0]))

/** Aperta e solta o acorde (canal 1). */
export function play(link: FakeLink, notes: number[]): void {
  press(link, notes)
  release(link, notes)
}

import { parseRoute } from '../../src/ui/router'

test.each([
  ['#/', { name: 'setlists' }],
  ['', { name: 'setlists' }],
  ['#/setlist/s1', { name: 'setlist', id: 's1' }],
  ['#/songs', { name: 'songs' }],
  ['#/song/abc', { name: 'song', id: 'abc' }],
  ['#/settings', { name: 'settings' }],
  ['#/show/s9', { name: 'show', setlistId: 's9' }],
  ['#/xyz', { name: 'setlists' }],
])('parseRoute(%s)', (hash, route) => expect(parseRoute(hash)).toEqual(route))

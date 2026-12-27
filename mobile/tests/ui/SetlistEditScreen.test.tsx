import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { emptyData, type AppData } from '../../src/data/model'
import { getData, initStore } from '../../src/state/store'
import { ConfirmHost } from '../../src/ui/confirm'
import { SetlistEditScreen } from '../../src/ui/screens/SetlistEditScreen'
import { dropIndex, reorder } from '../../src/ui/sortable'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
beforeEach(() => nav.reset())

const show = () => render(<GestureHandlerRootView><SetlistEditScreen id="l" /><ConfirmHost /></GestureHandlerRootView>)
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const order = () => getData().setlists[0].songIds

function library(): AppData {
  const d = emptyData()
  d.songs = [
    { id: 'a', title: 'Evidências', artist: 'Chitãozinho', scene: 3, parts: [] },
    { id: 'b', title: 'Sozinho', scene: 4, parts: [] },
    { id: 'c', title: 'Tempo Perdido', scene: 12, parts: [] },
  ]
  d.setlists = [{ id: 'l', name: 'Show', songIds: ['b'] }]
  return d
}
function abc(): AppData {
  const d = library()
  d.setlists = [{ id: 'l', name: 'Show', songIds: ['a', 'b', 'c'] }]
  return d
}

test('reorder move o item e desloca os do meio', () => {
  expect(reorder(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
  expect(reorder(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  expect(reorder(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
})

test('dropIndex passa de uma linha quando o centro cruza o centro dela', () => {
  const mids = [50, 150, 250, 350]
  expect(dropIndex(mids, 0, 149)).toBe(0)
  expect(dropIndex(mids, 0, 151)).toBe(1)
  expect(dropIndex(mids, 0, 400)).toBe(3)
  expect(dropIndex(mids, 3, 249)).toBe(2)
  expect(dropIndex(mids, 3, -20)).toBe(0)
})

test('adiciona várias músicas pelo seletor, que continua aberto até "Pronto"', async () => {
  await initStore(library())
  await show()
  await press(/^Adicionar músicas/)
  const picker = within(screen.getByTestId('song-picker'))
  expect(picker.queryByText('Sozinho')).toBeNull()
  await fireEvent.press(picker.getByRole('button', { name: /Tempo Perdido/ }))
  await fireEvent.press(picker.getByRole('button', { name: /Evidências/ }))
  expect(order()).toEqual(['b', 'c', 'a'])
  expect(picker.getByText('Todas as músicas da biblioteca já estão nesta setlist.')).toBeOnTheScreen()
  await press('Pronto')
  expect(screen.queryByTestId('song-picker')).toBeNull()
})

test('voltar do Android fecha o seletor sem adicionar', async () => {
  await initStore(library())
  await show()
  await press(/^Adicionar músicas/)
  await fireEvent(screen.getByTestId('song-picker'), 'requestClose')
  expect(screen.queryByTestId('song-picker')).toBeNull()
  expect(order()).toEqual(['b'])
})

test('leitor de tela move a música pela alça', async () => {
  await initStore(abc())
  await show()
  await fireEvent(screen.getByLabelText('Mover Evidências'), 'accessibilityAction', { nativeEvent: { actionName: 'down' } })
  expect(order()).toEqual(['b', 'a', 'c'])
})

test('arrastar a primeira música para baixo da segunda', async () => {
  await initStore(abc())
  await show()
  for (const [i, id] of ['a', 'b', 'c'].entries()) {
    await fireEvent(screen.getByTestId(`row-${id}`), 'layout', { nativeEvent: { layout: { x: 0, y: i * 100, width: 300, height: 100 } } })
  }
  await act(async () => {
    fireGestureHandler(getByGestureTestId('drag-a'), [
      { state: State.BEGAN, translationY: 0, absoluteY: 400 },
      { state: State.ACTIVE, translationY: 0, absoluteY: 400 },
      { state: State.ACTIVE, translationY: 120, absoluteY: 520 },
      { state: State.END, translationY: 120, absoluteY: 520 },
    ])
  })
  expect(order()).toEqual(['b', 'a', 'c'])
})

test('tirar da setlist não apaga da biblioteca', async () => {
  await initStore(abc())
  await show()
  await press('Tirar Sozinho da setlist')
  expect(order()).toEqual(['a', 'c'])
  expect(getData().songs).toHaveLength(3)
})

test('renomeia ao terminar de digitar; nome vazio volta ao anterior', async () => {
  await initStore(abc())
  await show()
  const input = screen.getByLabelText('Nome da setlist')
  await fireEvent.changeText(input, ' Domingo ')
  await fireEvent(input, 'blur')
  expect(getData().setlists[0].name).toBe('Domingo')
  await fireEvent.changeText(input, '  ')
  await fireEvent(input, 'blur')
  expect(getData().setlists[0].name).toBe('Domingo')
  expect(input).toHaveProp('value', 'Domingo')
})

test('apagar pede confirmação', async () => {
  await initStore(abc())
  await show()
  await press('Apagar setlist')
  expect(screen.getByText('Apagar a setlist "Show"?')).toBeOnTheScreen()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Apagar setlist' }).at(-1)!)
  await act(async () => {})
  expect(getData().setlists).toEqual([])
  expect(nav.back).toHaveBeenCalledTimes(1)
})

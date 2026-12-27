import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { askConfirm, ConfirmHost, isConfirmOpen } from '../../src/ui/confirm'

/** Pergunta sem esperar a resposta (await numa Promise a resolveria). */
async function open(title = 'Apagar a setlist?') {
  const box: { answer?: Promise<boolean> } = {}
  await act(async () => { box.answer = askConfirm({ title, message: 'As músicas continuam.', confirmLabel: 'Apagar setlist', tone: 'danger' }) })
  return box
}

test('confirmar responde true e fecha', async () => {
  await render(<ConfirmHost />)
  const box = await open()
  expect(screen.getByText('Apagar a setlist?')).toBeOnTheScreen()
  expect(screen.getByText('As músicas continuam.')).toBeOnTheScreen()
  expect(isConfirmOpen()).toBe(true)
  await fireEvent.press(screen.getByRole('button', { name: 'Apagar setlist' }))
  expect(await box.answer).toBe(true)
  expect(isConfirmOpen()).toBe(false)
  expect(screen.queryByText('Apagar a setlist?')).toBeNull()
})

test('Cancelar responde false', async () => {
  await render(<ConfirmHost />)
  const box = await open()
  await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
  expect(await box.answer).toBe(false)
})

test('o botão voltar do Android responde false', async () => {
  await render(<ConfirmHost />)
  const box = await open()
  await fireEvent(screen.getByTestId('confirm-modal'), 'requestClose')
  expect(await box.answer).toBe(false)
  expect(isConfirmOpen()).toBe(false)
})

test('só um diálogo por vez: o anterior responde false', async () => {
  await render(<ConfirmHost />)
  const first = await open('Primeiro?')
  const second = await open('Segundo?')
  expect(await first.answer).toBe(false)
  expect(screen.queryByText('Primeiro?')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Apagar setlist' }))
  expect(await second.answer).toBe(true)
})

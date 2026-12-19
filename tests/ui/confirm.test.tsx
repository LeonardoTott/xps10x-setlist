import { render, screen, fireEvent, waitFor } from '@testing-library/preact'
import { askConfirm, ConfirmHost, isConfirmOpen } from '../../src/ui/confirm'

test('confirmar resolve true e fecha o diálogo', async () => {
  render(<ConfirmHost />)
  const answer = askConfirm({ title: 'Apagar a setlist?', message: 'As músicas continuam.', confirmLabel: 'Apagar setlist', tone: 'danger' })
  const dialog = await screen.findByRole('alertdialog', { name: 'Apagar a setlist?' })
  expect(dialog.textContent).toContain('As músicas continuam.')
  expect(isConfirmOpen()).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Apagar setlist' }))
  expect(await answer).toBe(true)
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(isConfirmOpen()).toBe(false)
})

test('Esc cancela, e o foco começa no Cancelar', async () => {
  render(<ConfirmHost />)
  const answer = askConfirm({ title: 'Sair do show?', confirmLabel: 'Sair do show' })
  await screen.findByRole('alertdialog')
  await waitFor(() => expect(document.activeElement?.textContent).toBe('Cancelar'))
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(await answer).toBe(false)
})

test('tocar fora do diálogo cancela', async () => {
  const { container } = render(<ConfirmHost />)
  const answer = askConfirm({ title: 'Apagar?', confirmLabel: 'Apagar', tone: 'danger' })
  await screen.findByRole('alertdialog')
  fireEvent.click(container.querySelector('.dialog-backdrop')!)
  expect(await answer).toBe(false)
})

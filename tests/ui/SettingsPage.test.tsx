import 'fake-indexeddb/auto'
import { render, screen, fireEvent } from '@testing-library/preact'
import { SettingsPage } from '../../src/ui/pages/SettingsPage'
import { initStore } from '../../src/ui/store'
import { emptyData } from '../../src/data/model'

test('exportar não libera o arquivo antes de o download começar', async () => {
  vi.useFakeTimers()
  await initStore(emptyData())
  const revoke = vi.fn()
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: revoke })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(<SettingsPage />)
  fireEvent.click(screen.getByText('Exportar backup'))
  expect(click).toHaveBeenCalledOnce()
  expect(revoke).not.toHaveBeenCalled()
  vi.advanceTimersByTime(60_000)
  expect(revoke).toHaveBeenCalledWith('blob:x')
  vi.useRealTimers()
})

/** Navegação simulada: registra os destinos e deixa o teste acionar o "voltar". */
type Prevent = (o: { data: { action: object }; repeat: () => void }) => void

export const nav = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  prevent: false,
  onPrevented: null as Prevent | null,
  allow: jest.fn(),
  /** Aperta "voltar": devolve a função que diz se a tela saiu. */
  pressBack() {
    const left = jest.fn()
    if (nav.prevent) nav.onPrevented!({ data: { action: {} }, repeat: left })
    else left()
    return left
  },
  reset() {
    nav.push.mockClear(); nav.navigate.mockClear(); nav.replace.mockClear(); nav.back.mockClear(); nav.allow.mockClear()
    nav.prevent = false; nav.onPrevented = null
  },
}

export const routerMock = {
  router: nav,
  usePreventRemove: (prevent: boolean, cb: Prevent) => { nav.prevent = prevent; nav.onPrevented = cb; return nav.allow },
}

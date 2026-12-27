// AsyncStorage em memória, com funções comuns para os testes poderem usar jest.spyOn.
jest.mock('@react-native-async-storage/async-storage', () => {
  const items = new Map()
  const storage = {
    getItem: async k => (items.has(k) ? items.get(k) : null),
    setItem: async (k, v) => { items.set(k, v) },
    removeItem: async k => { items.delete(k) },
    clear: async () => { items.clear() },
  }
  return { __esModule: true, default: storage }
})

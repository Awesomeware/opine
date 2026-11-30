import type { InjectionKey } from 'vue'

export const menuContext: InjectionKey<{ close: () => void }> = Symbol('Menu')

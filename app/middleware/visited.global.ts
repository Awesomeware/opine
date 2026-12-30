import { recordVisit } from '../utils/visit'

export default defineNuxtRouteMiddleware((to) => {
  // The home page chooses its destination before that destination records the visit.
  if (import.meta.client && to.path !== '/') recordVisit()
})

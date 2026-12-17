<script setup lang="ts">
import { ref, watch } from 'vue'
import AppearanceSelect from '../../layers/ui/app/components/AppearanceSelect.vue'

// The blocking head script has already applied the preference before app startup.
const initial = import.meta.client ? document.documentElement.dataset.appearance : 'system'
const preference = ref<'system' | 'light' | 'dark'>(
  initial === 'light' || initial === 'dark' ? initial : 'system',
)

watch(preference, (value) => {
  document.documentElement.dataset.appearance = value
  document.documentElement.style.colorScheme = value === 'system' ? 'light dark' : value
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `opine-appearance=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
  } catch {
    // The current selection still applies when cookies are unavailable.
  }
})
</script>

<template>
  <AppearanceSelect v-model="preference" />
</template>

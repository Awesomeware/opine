<script setup lang="ts">
import Icon from '../../../../ui/app/components/Icon.vue'
import type { CommentType } from '../../../shared/discussion/contribution-types'

defineProps<{ type: CommentType }>()

const icons = {
  context: 'context',
  different_view: 'different-view',
  suggestion: 'suggestion',
  discussion: 'question',
  same_experience: 'context',
} as const
</script>

<template><Icon :name="icons[type]" /></template>

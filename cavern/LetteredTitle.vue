<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <h2 :aria-label="text"><span class="versal">{{ text[0] }}</span>{{ text.slice(1) }}</h2>
</template>

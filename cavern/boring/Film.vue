<script setup lang="ts">
import { ref } from 'vue'
import { asset, type studies } from '../content'

defineProps<{ study: (typeof studies)[number] }>()
const failed = ref(false)
</script>

<template>
  <video
    controls
    muted
    playsinline
    preload="none"
    autoplay
    :aria-label="study.name + ' film'"
    :poster="asset('films/' + study.id + '.jpg')"
    :src="asset('films/' + study.id + '.mp4')"
    @error="failed = true"
  >
    <track kind="captions" srclang="en" label="English" :src="asset('films/' + study.id + '.vtt')" default />
  </video>
  <p v-if="failed" role="status">Film unavailable. The project notes are still here.</p>
</template>

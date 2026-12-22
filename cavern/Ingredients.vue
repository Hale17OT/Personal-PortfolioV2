<script setup lang="ts">
import { destinationNames, ingredientMarks, ingredients } from './content'
import { ref, watch } from 'vue'
import './hearth.css'

const props = defineProps<{ selected: number; fallback: boolean; pouring?: boolean }>()
function label(name: string) {
  return name.length > 10 ? name.replace(' ', '\n') : name
}
const emit = defineEmits<{ choose: [index:number]; hover: [index:number] }>()
const preview=ref(-1)
let focused = -1
watch(() => props.pouring, pouring => highlight(pouring ? -1 : focused))
function focus(index:number) {
  focused = index
  highlight(index)
}
function highlight(index:number) {
  if (props.pouring && index >= 0) return
  if (preview.value === index) return
  preview.value=index
  emit('hover',index)
}
</script>

<template>
  <div class="tray" :class="{ 'tray-fallback':fallback }">
    <div id="ingredients" role="group" aria-label="Project ingredients">
      <button v-for="(item,i) in ingredients" :key="i" :id="'bottle-'+i"
        :aria-pressed="i===selected"
        :aria-label="item.name+' \u00b7 '+destinationNames[i]" @click="emit('choose',i)"
        @focus="focus(i)" @blur="focus(-1)" @pointermove="highlight(i)" @pointerleave="highlight(-1)">
        <span class="bottle-name">
          <svg class="bottle-mark" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round">
            <path :d="ingredientMarks[i]"/>
          </svg>
          <span>{{ fallback ? destinationNames[i] : label(item.name) }}</span>
        </span>
      </button>
    </div>
    <p v-if="!fallback && (preview>=0 || selected>=0)" class="ingredient-caption" aria-hidden="true">{{destinationNames[preview>=0 ? preview : selected]}}</p>
  </div>
</template>

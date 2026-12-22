<script setup lang="ts">
import { computed } from 'vue'
import { asset, destinationIds, destinationNames, hstack, ingredients, profile, relicNames, studies } from './content'
import { relicRoute, type Route } from './journey'
import LetteredTitle from './LetteredTitle.vue'

const props = defineProps<{ route:Route; selection:number; inspecting:boolean; brewed:boolean }>()
const project = computed(() => props.route === relicRoute(hstack.id) ? hstack : studies[props.selection])
const object = computed(() => props.route === relicRoute(hstack.id) ? hstack.object
  : props.inspecting ? relicNames[props.selection] : ingredients[props.selection]?.name)
</script>

<template>
  <template v-if="project">
    <p class="rubric">{{ object }} · {{ project.role }}</p>
    <LetteredTitle id="scroll-title" :text="project.name" />
    <p class="project-summary">{{project.detail}}</p>
    <p v-if="brewed" class="film-credit">{{'recording' in project && project.recording ? 'Screen recording' : 'Illustrative animated overview'}} · Silent film</p>
    <p v-if="selection===5 && brewed" class="film-credit">Generated app demonstration with synthetic project data</p>
    <p v-if="'status' in project && project.status" class="film-credit">{{project.status}}</p>
    <h3>The trouble</h3>
    <p>{{project.problem}}</p>
    <h3>How it was wrought</h3>
    <ul><li v-for="decision in project.decisions" :key="decision">{{decision}}</li></ul>
    <h3>What came of it</h3>
    <p>{{project.delivery}}</p>
    <h3>Tools of the craft</h3>
    <p>{{project.stack.join(' · ')}}</p>
  </template>
  <template v-else-if="selection>=0">
    <p class="rubric">{{ object }}</p>
    <LetteredTitle id="scroll-title" :text="destinationNames[selection]" />
    <template v-if="destinationIds[selection]==='cv'">
      <p class="project-summary">{{profile.summary}}</p>
      <p>{{profile.based}}<br>{{profile.availability}}</p>
      <p><a :href="asset('Hallelujah-Abdissa-CV.pdf')" download>Download CV</a></p>
      <h3>Schooling</h3>
      <p v-for="entry in profile.education" :key="entry.school"><strong>{{entry.degree}}</strong><br>{{entry.school}} · {{entry.period}}</p>
      <h3>Certification</h3>
      <p v-for="entry in profile.credentials" :key="entry.id">{{entry.title}}<br>{{entry.year}} · ID {{entry.id}}</p>
      <h3>Languages</h3>
      <p>{{profile.languages.map(item=>`${item.name} (${item.level.toLowerCase()})`).join(' · ')}}</p>
      <h3>Skills of the hand</h3>
      <p v-for="group in profile.expertise" :key="group.title"><strong>{{group.title}}</strong><br>{{group.items.join(' · ')}}</p>
    </template>
    <template v-else>
      <p class="project-summary">Software development and consulting.</p>
      <ol class="experience-list">
        <li v-for="job in profile.experience" :key="job.org">
          <h3>{{job.org}}</h3>
          <p><strong>{{job.role}}</strong><br>{{job.period}}</p>
          <p>{{job.summary}}</p>
          <ul><li v-for="item in job.bullets" :key="item">{{item}}</li></ul>
        </li>
      </ol>
    </template>
  </template>
  <template v-else-if="route==='contact'">
    <p class="rubric">Correspondence</p>
    <LetteredTitle id="scroll-title" text="Get in touch" />
    <p class="project-summary">{{profile.contactNote}}</p>
    <p>{{profile.based}}</p>
    <h3>Services</h3>
    <p v-for="service in profile.services" :key="service.title"><strong>{{service.title}}</strong><br>{{service.description}}</p>
  </template>
  <template v-else>
    <LetteredTitle id="scroll-title" text="Hallelujah Abdissa" />
    <p class="project-summary">{{profile.summary}}</p>
    <p>{{profile.introDetail}}</p>
    <h3>The maker’s creed</h3>
    <p>{{profile.philosophy.body}}</p>
    <ul><li v-for="value in profile.philosophy.values" :key="value">{{value}}</li></ul>
  </template>
</template>

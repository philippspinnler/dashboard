<template>
  <div ref="root">
    <div v-for="day in filteredDays" :key="day.date">
      <div class="date-container">
        <div class="day">
          <h1 class="title">{{ day.day }}</h1>
        </div>
        <div class="date subtitle">{{ day.date }}</div>
      </div>
      <div class="event-container" v-for="event in day.events" :key="event.summary">
        <div class="event-special" v-if="event.special_event">
          <div>
            <h2>
              <Gift v-if="event.special_event.type === 'birthday'" />
              <Heart v-else />
              {{ event.special_event.name }}
            </h2>
          </div>
          <div>{{ event.special_event.years }}</div>
        </div>
        <div
          class="event"
          v-if="!event.special_event"
          :style="{ borderLeft: `solid #${event.color} 0.22rem` }"
        >
          <div v-if="event.all_day" class="event-all-day">
            <span>Den ganzen Tag</span>
          </div>
          <h2 v-if="!event.all_day">{{ event.start_time }}</h2>
          {{ event.summary }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import Gift from 'iconoir-vue/regular/Gift'
import Heart from 'iconoir-vue/regular/Heart'

const { data } = useWidgetData('/api/calendar', 900000)
const days = computed(() => data.value || [])

// What fits depends on the height the column gets (the warnings below take a
// line each), so measure: render the whole list, find the first event that
// would reach past the clipping content area, and cut there. Whole events only,
// and a day left without any event is dropped, so no lone day heading remains.
const UNCLIPPED_MAX_EVENTS = 8 // zones without a height limit (top/bottom rows)
const root = ref(null)
const maxEvents = ref(Infinity)

const filteredDays = computed(() => {
  let left = maxEvents.value
  const result = []
  for (const day of days.value) {
    const events = day.events.slice(0, left)
    left -= events.length
    if (events.length) result.push({ ...day, events })
  }
  return result
})

async function fit() {
  const el = root.value
  const clip = el?.closest('.zone-widgets')
  maxEvents.value = clip ? Infinity : UNCLIPPED_MAX_EVENTS
  if (!clip) return
  await nextTick()
  // Space taken below the calendar's own content: its widget padding/margin
  // plus any widgets that follow it in the column. An unframed calendar at the
  // end of the column needs none of it, the padding would just be a blank gap.
  const widget = el.closest('.widget')
  const last = widget.parentElement.lastElementChild
  const trailing = last !== widget || widget.classList.contains('widget-glassmorphism')
    ? last.getBoundingClientRect().bottom + parseFloat(getComputedStyle(last).marginBottom) - el.getBoundingClientRect().bottom
    : 0
  const limit = clip.getBoundingClientRect().bottom - trailing
  const events = [...el.querySelectorAll('.event-container')]
  const firstCut = events.findIndex((e) => e.getBoundingClientRect().bottom > limit + 0.5)
  if (firstCut >= 0) maxEvents.value = firstCut
}

watch(days, fit, { flush: 'post' })
let resizeObserver = null
onMounted(() => {
  const clip = root.value?.closest('.zone-widgets')
  if (clip) {
    resizeObserver = new ResizeObserver(fit) // fires once on observe, then on every height change
    resizeObserver.observe(clip)
  }
  document.fonts?.ready.then(fit)
})
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<style scoped>
.date-container {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.45rem;
}

.event-container {
  margin-bottom: 0.66rem;
}

.event-container:last-child {
  margin-bottom: 2.2rem;
}

div:last-child > .event-container:last-child {
  margin-bottom: 0;
}

.event {
  background-color: rgb(255, 255, 255, 0.2);
  padding: 1.1rem;
  border-radius: 0.66rem;
}

.event-special {
  background-color: rgb(255, 255, 255, 0.2);
  display: flex;
  justify-content: space-between;
  padding: 1.1rem;
  align-items: center;
  border-radius: 0.66rem;
}

.event-special h2 {
  display: flex;
  align-items: center;
  gap: 0.44rem;
}

.event-all-day {
  margin-bottom: 0.44rem;
}

.event-all-day span {
  background-color: rgb(255, 255, 255, 0.7);
  padding: 0.22rem;
  border-radius: 0.33rem;
  color: rgb(50, 50, 50);
}
</style>

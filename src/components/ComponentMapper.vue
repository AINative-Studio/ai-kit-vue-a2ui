<script setup lang="ts">
/**
 * ComponentMapper
 * Maps A2UI component types to their Vue implementations
 */
import { ref, watch, computed } from 'vue'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'

const props = defineProps<{
  component: A2UIComponent
  componentsById: Record<string, A2UIComponent>
  dataModel: Record<string, unknown>
}>()

const emit = defineEmits<{
  action: [action: string, context: Record<string, unknown>]
  dataChange: [path: string, value: unknown]
}>()

/**
 * Resolves a value from the data model using JSON Pointer.
 * Falls back to the literal value if the pointer doesn't resolve.
 */
function resolveValue(value: unknown): unknown {
  if (typeof value !== 'string') return value
  if (value.startsWith('/')) {
    const resolved = JSONPointer.resolve(props.dataModel, value)
    return resolved !== undefined ? resolved : value
  }
  return value
}

/**
 * Reports a local value change back to the parent, but only when the raw
 * property is actually a JSON Pointer path (not a literal default) -
 * writing a literal's "path" back would corrupt the data model.
 */
function reportDataChange(rawProperty: unknown, newValue: unknown): void {
  if (typeof rawProperty === 'string' && rawProperty.startsWith('/')) {
    emit('dataChange', rawProperty, newValue)
  }
}

function resolveChildren(): A2UIComponent[] {
  if (!props.component.children || props.component.children.length === 0) return []
  return props.component.children
    .map((childId) => props.componentsById[childId])
    .filter((child): child is A2UIComponent => child !== undefined)
}

// --- textfield state ---
const textInitialValue = computed(() =>
  String(resolveValue(props.component.properties?.['value']) || '')
)
const textValue = ref(textInitialValue.value)
watch(textInitialValue, (v) => {
  textValue.value = v
})
const textInputType = computed(() => String(props.component.properties?.['inputType'] || 'text'))
const textPlaceholder = computed(() => String(props.component.properties?.['placeholder'] || ''))

function handleTextChange(event: Event) {
  const newValue = (event.target as HTMLInputElement).value
  textValue.value = newValue
  reportDataChange(props.component.properties?.['value'], newValue)

  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, value: newValue })
  }
}

function handleButtonClick() {
  const action = props.component.properties?.['action']
  emit('action', String(action || 'click'), { componentId: props.component.id })
}
</script>

<template>
  <!-- Text -->
  <div v-if="component.type === 'text'">{{ resolveValue(component.properties?.['value']) }}</div>

  <!-- Heading -->
  <component
    :is="`h${component.properties?.['level'] || 1}`"
    v-else-if="component.type === 'heading'"
  >
    {{ resolveValue(component.properties?.['value']) }}
  </component>

  <!-- Button -->
  <button v-else-if="component.type === 'button'" @click="handleButtonClick">
    {{ resolveValue(component.properties?.['label']) || 'Button' }}
  </button>

  <!-- Container -->
  <div v-else-if="component.type === 'container'" class="a2ui-container">
    <ComponentMapper
      v-for="child in resolveChildren()"
      :key="child.id"
      :component="child"
      :components-by-id="componentsById"
      :data-model="dataModel"
      @action="(a, c) => emit('action', a, c)"
      @data-change="(p, v) => emit('dataChange', p, v)"
    />
  </div>

  <!-- Divider -->
  <hr v-else-if="component.type === 'divider'" />

  <!-- TextField -->
  <div v-else-if="component.type === 'textfield'" class="a2ui-textfield">
    <label :for="component.id">{{ resolveValue(component.properties?.['label']) }}</label>
    <input
      :id="component.id"
      :type="textInputType"
      :placeholder="textPlaceholder"
      :disabled="Boolean(component.properties?.['disabled'])"
      :required="Boolean(component.properties?.['required'])"
      :value="textValue"
      @input="handleTextChange"
    />
  </div>

  <!-- Unknown component type -->
  <div v-else class="a2ui-unknown">Unknown component: {{ component.type }}</div>
</template>

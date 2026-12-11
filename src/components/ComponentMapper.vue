<script setup lang="ts">
/**
 * ComponentMapper
 * Maps A2UI component types to their Vue implementations
 */
import { ref, watch, computed } from 'vue'
import { format, parseISO } from 'date-fns'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'
import {
  CheckboxRoot,
  CheckboxIndicator,
  SliderRoot,
  SliderTrack,
  SliderRange,
  SliderThumb,
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectPortal,
  SelectContent,
  SelectViewport,
  SelectItem,
  SelectItemText,
  TabsRoot,
  TabsList,
  TabsTrigger,
  TabsContent,
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  PopoverRoot,
  PopoverTrigger,
  PopoverPortal,
  PopoverContent,
  CalendarRoot,
} from 'reka-ui'
import { resolveIcon } from '../lib/icon-map'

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

function forwardAction(a: string, c: Record<string, unknown>) {
  emit('action', a, c)
}
function forwardDataChange(p: string, v: unknown) {
  emit('dataChange', p, v)
}

// --- button ---
function handleButtonClick() {
  const action = props.component.properties?.['action']
  emit('action', String(action || 'click'), { componentId: props.component.id })
}

// --- textfield ---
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

function handleTextBlur() {
  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, value: textValue.value })
  }
}

// --- checkbox ---
const checkboxInitialValue = computed(() =>
  Boolean(resolveValue(props.component.properties?.['checked']))
)
const checkboxValue = ref(checkboxInitialValue.value)
watch(checkboxInitialValue, (v) => {
  checkboxValue.value = v
})

function handleCheckboxChange(newChecked: boolean) {
  checkboxValue.value = newChecked
  reportDataChange(props.component.properties?.['checked'], newChecked)

  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, checked: newChecked })
  }
}

// --- choicepicker ---
const choiceInitialValue = computed(() =>
  String(resolveValue(props.component.properties?.['value']) || '')
)
const choiceValue = ref(choiceInitialValue.value)
watch(choiceInitialValue, (v) => {
  choiceValue.value = v
})
const choiceOptions = computed(() => {
  const optionsValue = props.component.properties?.['options']
  return (Array.isArray(optionsValue) ? optionsValue : resolveValue(optionsValue)) as
    | Array<{ value: string; label: string }>
    | undefined
})

function handleChoiceChange(newValue: unknown) {
  const value = String(newValue ?? '')
  choiceValue.value = value
  reportDataChange(props.component.properties?.['value'], value)

  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, value })
  }
}

// --- list ---
const listItems = computed(() => {
  const itemsValue = props.component.properties?.['items']
  return (Array.isArray(itemsValue) ? itemsValue : resolveValue(itemsValue)) as
    | Array<{ id: string; label: string; description?: string }>
    | undefined
})
const listClickable = computed(() => props.component.properties?.['clickable'] !== false)
const listOrdered = computed(() => Boolean(props.component.properties?.['ordered']))
const listDividers = computed(() => Boolean(props.component.properties?.['dividers']))

function handleListItemClick(itemId: string) {
  const action = props.component.properties?.['action']
  if (action && listClickable.value) {
    emit('action', String(action), { componentId: props.component.id, itemId })
  }
}

// --- tabs ---
const tabsDefaultValue = computed(() =>
  String(resolveValue(props.component.properties?.['defaultValue']) || '')
)
const tabsItems = computed(
  () =>
    props.component.properties?.['tabs'] as
      | Array<{ value: string; label: string; content?: string }>
      | undefined
)
const tabsChildren = computed(() => resolveChildren())
const tabsTriggerChildren = computed(() => tabsChildren.value.filter((c) => c.type === 'tab-trigger'))
const tabsContentChildren = computed(() => tabsChildren.value.filter((c) => c.type === 'tab-content'))

function tabContentChildrenOf(content: A2UIComponent): A2UIComponent[] {
  const ids = content.children || []
  return ids.map((id) => props.componentsById[id]).filter((c): c is A2UIComponent => c !== undefined)
}

function handleTabsChange(newValue: unknown) {
  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, value: String(newValue) })
  }
}

// --- slider ---
const sliderInitialValue = computed(() =>
  Number(resolveValue(props.component.properties?.['value']) || 0)
)
const sliderValue = ref<number[]>([sliderInitialValue.value])
watch(sliderInitialValue, (v) => {
  sliderValue.value = [v]
})
const sliderMin = computed(() => Number(props.component.properties?.['min'] || 0))
const sliderMax = computed(() => Number(props.component.properties?.['max'] || 100))
const sliderStep = computed(() => Number(props.component.properties?.['step'] || 1))
const sliderShowValue = computed(() => Boolean(props.component.properties?.['showValue']))

function handleSliderChange(newValue: number[] | undefined) {
  if (!newValue) return
  sliderValue.value = newValue
  reportDataChange(props.component.properties?.['value'], newValue[0])

  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, value: newValue[0] })
  }
}

// --- modal ---
const modalInitialOpen = computed(() => Boolean(resolveValue(props.component.properties?.['open'])))
const modalOpen = ref(modalInitialOpen.value)
watch(modalInitialOpen, (v) => {
  modalOpen.value = v
})
const modalChildren = computed(() => resolveChildren())
const modalTitleChild = computed(() => modalChildren.value.find((c) => c.type === 'text'))
const modalTitleValue = computed(() =>
  modalTitleChild.value
    ? String(resolveValue(modalTitleChild.value.properties?.['value']) || '')
    : undefined
)
const modalBodyChildren = computed(() =>
  modalChildren.value.filter((c) => c.id !== modalTitleChild.value?.id)
)

function handleModalOpenChange(newOpen: boolean) {
  modalOpen.value = newOpen
  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id, open: newOpen })
  }
}

// --- dateTimeInput ---
const dateInitialValueRaw = computed(() => resolveValue(props.component.properties?.['value']))
const dateInitialValue = computed(() => {
  const raw = dateInitialValueRaw.value
  return typeof raw === 'string' && raw ? parseISO(raw) : undefined
})
const dateValue = ref<Date | undefined>(dateInitialValue.value)
watch(dateInitialValueRaw, () => {
  dateValue.value = dateInitialValue.value
})
const datePopoverOpen = ref(false)
const datePlaceholder = computed(() => String(props.component.properties?.['placeholder'] || 'Pick a date'))
const dateFormatted = computed(() => (dateValue.value ? format(dateValue.value, 'MMMM do, yyyy') : ''))

function handleDateSelect(newDate: Date | undefined) {
  dateValue.value = newDate
  datePopoverOpen.value = false

  if (newDate) {
    reportDataChange(props.component.properties?.['value'], newDate.toISOString())
    const action = props.component.properties?.['action']
    if (action) {
      emit('action', String(action), { componentId: props.component.id, value: newDate.toISOString() })
    }
  }
}

// --- image ---
const imageSrc = computed(() => String(resolveValue(props.component.properties?.['src']) || ''))
const imageAlt = computed(() => String(resolveValue(props.component.properties?.['alt']) || ''))
const imageCircular = computed(() => Boolean(props.component.properties?.['circular']))

// --- video ---
const videoSrc = computed(() => String(resolveValue(props.component.properties?.['src']) || ''))
const videoPoster = computed(() => {
  const poster = props.component.properties?.['poster']
  return poster ? String(resolveValue(poster)) : undefined
})

// --- audioPlayer ---
const audioSrc = computed(() => String(resolveValue(props.component.properties?.['src']) || ''))
const audioTitle = computed(() => {
  const title = props.component.properties?.['title']
  return title ? String(resolveValue(title)) : undefined
})

// --- icon ---
const iconName = computed(() => String(props.component.properties?.['name'] || ''))
const iconComponent = computed(() => resolveIcon(iconName.value))
function handleIconClick() {
  const action = props.component.properties?.['action']
  if (action) {
    emit('action', String(action), { componentId: props.component.id })
  }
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
      @action="forwardAction"
      @data-change="forwardDataChange"
    />
  </div>

  <!-- Divider -->
  <hr v-else-if="component.type === 'divider'" role="separator" />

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
      @blur="handleTextBlur"
    />
  </div>

  <!-- CheckBox -->
  <div v-else-if="component.type === 'checkbox'" class="a2ui-checkbox">
    <CheckboxRoot
      :id="component.id"
      :model-value="checkboxValue"
      :disabled="Boolean(component.properties?.['disabled'])"
      :required="Boolean(component.properties?.['required'])"
      @update:model-value="(v) => handleCheckboxChange(Boolean(v))"
    >
      <CheckboxIndicator />
    </CheckboxRoot>
    <label :for="component.id">{{ resolveValue(component.properties?.['label']) }}</label>
  </div>

  <!-- ChoicePicker -->
  <div v-else-if="component.type === 'choicepicker'" class="a2ui-choicepicker">
    <label :for="component.id">{{ resolveValue(component.properties?.['label']) }}</label>
    <SelectRoot
      :model-value="choiceValue"
      :disabled="Boolean(component.properties?.['disabled'])"
      @update:model-value="handleChoiceChange"
    >
      <SelectTrigger :id="component.id">
        <SelectValue :placeholder="String(component.properties?.['placeholder'] || 'Select...')" />
      </SelectTrigger>
      <SelectPortal>
        <SelectContent>
          <SelectViewport>
            <SelectItem
              v-for="option in choiceOptions"
              :key="option.value"
              :value="option.value"
            >
              <SelectItemText>{{ option.label }}</SelectItemText>
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>

  <!-- List -->
  <component
    :is="listOrdered ? 'ol' : 'ul'"
    v-else-if="component.type === 'list'"
    class="a2ui-list"
  >
    <li v-for="(item, index) in listItems" :key="item.id">
      <button v-if="listClickable" type="button" @click="handleListItemClick(item.id)">
        <div>{{ item.label }}</div>
        <div v-if="item.description">{{ item.description }}</div>
      </button>
      <div v-else>
        <div>{{ item.label }}</div>
        <div v-if="item.description">{{ item.description }}</div>
      </div>
      <hr v-if="listDividers && listItems && index < listItems.length - 1" role="separator" />
    </li>
  </component>

  <!-- Tabs -->
  <div v-else-if="component.type === 'tabs'" class="a2ui-tabs">
    <TabsRoot
      v-if="tabsItems && tabsItems.length > 0"
      :default-value="tabsDefaultValue || tabsItems[0]?.value"
      @update:model-value="handleTabsChange"
    >
      <TabsList>
        <TabsTrigger v-for="tab in tabsItems" :key="tab.value" :value="tab.value">
          {{ tab.label }}
        </TabsTrigger>
      </TabsList>
      <TabsContent v-for="tab in tabsItems" :key="tab.value" :value="tab.value">
        {{ tab.content || '' }}
      </TabsContent>
    </TabsRoot>
    <TabsRoot
      v-else-if="component.children && component.children.length > 0"
      :default-value="tabsDefaultValue"
      @update:model-value="handleTabsChange"
    >
      <TabsList>
        <TabsTrigger
          v-for="trigger in tabsTriggerChildren"
          :key="trigger.id"
          :value="String(trigger.properties?.['value'] || '')"
        >
          {{ String(trigger.properties?.['label'] || '') }}
        </TabsTrigger>
      </TabsList>
      <TabsContent
        v-for="content in tabsContentChildren"
        :key="content.id"
        :value="String(content.properties?.['value'] || '')"
      >
        <ComponentMapper
          v-for="child in tabContentChildrenOf(content)"
          :key="child.id"
          :component="child"
          :components-by-id="componentsById"
          :data-model="dataModel"
          @action="forwardAction"
          @data-change="forwardDataChange"
        />
      </TabsContent>
    </TabsRoot>
    <div v-else>[Empty tabs]</div>
  </div>

  <!-- Slider -->
  <div v-else-if="component.type === 'slider'" class="a2ui-slider">
    <div>
      <label :for="component.id">{{ resolveValue(component.properties?.['label']) }}</label>
      <span v-if="sliderShowValue">{{ sliderValue[0] }}</span>
    </div>
    <SliderRoot
      :id="component.id"
      :model-value="sliderValue"
      :min="sliderMin"
      :max="sliderMax"
      :step="sliderStep"
      :disabled="Boolean(component.properties?.['disabled'])"
      @update:model-value="handleSliderChange"
    >
      <SliderTrack>
        <SliderRange />
      </SliderTrack>
      <SliderThumb />
    </SliderRoot>
  </div>

  <!-- Modal -->
  <DialogRoot v-else-if="component.type === 'modal'" :open="modalOpen" @update:open="handleModalOpenChange">
    <DialogPortal>
      <DialogOverlay />
      <DialogContent>
        <DialogTitle v-if="modalTitleValue !== undefined">{{ modalTitleValue }}</DialogTitle>
        <ComponentMapper
          v-for="child in modalBodyChildren"
          :key="child.id"
          :component="child"
          :components-by-id="componentsById"
          :data-model="dataModel"
          @action="forwardAction"
          @data-change="forwardDataChange"
        />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>

  <!-- DateTimeInput -->
  <div v-else-if="component.type === 'dateTimeInput'" class="a2ui-datetimeinput">
    <PopoverRoot v-model:open="datePopoverOpen">
      <PopoverTrigger :id="component.id" :disabled="Boolean(component.properties?.['disabled'])">
        {{ dateFormatted || datePlaceholder }}
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent>
          <CalendarRoot v-slot="{ grid, weekDays }" :model-value="dateValue as any" @update:model-value="(v: any) => handleDateSelect(v ? new Date(v.toDate('UTC')) : undefined)">
            <div v-for="month in grid" :key="month.value.toString()">
              <div v-for="day in weekDays" :key="day">{{ day }}</div>
            </div>
          </CalendarRoot>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>

  <!-- Image -->
  <template v-else-if="component.type === 'image'">
    <div v-if="imageCircular" class="a2ui-avatar">
      <img :src="imageSrc" :alt="imageAlt" />
    </div>
    <img v-else :src="imageSrc" :alt="imageAlt" class="a2ui-image" />
  </template>

  <!-- Video -->
  <div v-else-if="component.type === 'video'" class="a2ui-video">
    <video :src="videoSrc" :poster="videoPoster" controls />
  </div>

  <!-- AudioPlayer -->
  <div v-else-if="component.type === 'audioPlayer'" class="a2ui-audioplayer">
    <p v-if="audioTitle">{{ audioTitle }}</p>
    <audio :src="audioSrc" controls />
  </div>

  <!-- Icon -->
  <button
    v-else-if="component.type === 'icon' && component.properties?.['action']"
    type="button"
    class="a2ui-icon"
    :aria-label="iconName"
    @click="handleIconClick"
  >
    <component :is="iconComponent" />
  </button>
  <span v-else-if="component.type === 'icon'" class="a2ui-icon" aria-hidden="true">
    <component :is="iconComponent" />
  </span>

  <!-- Unknown component type -->
  <div v-else :data-component-type="component.type">[{{ component.type }}]</div>
</template>

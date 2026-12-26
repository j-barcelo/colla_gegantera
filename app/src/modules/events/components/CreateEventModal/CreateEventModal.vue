<script setup lang="ts">
import CollaListItem from '@/core/components/CollaListItem/CollaListItem.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useErrorToast } from '@/core/composables/useErrorToast';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import EventItineraryField from '@/modules/events/components/EventItineraryField/EventItineraryField.vue';
import EventPosterField from '@/modules/events/components/EventPosterField/EventPosterField.vue';
import SelectLinkedCollasModal from '@/modules/events/components/SelectLinkedCollasModal/SelectLinkedCollasModal.vue';
import { IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/vue';
import {
  AppButton,
  AppInput,
  iconCheck,
  iconClose,
  iconDelete,
  iconShare,
  optimizePosterToWebp,
  resolveStorageUrl,
  toDateTimeLocalInput,
  validators,
  type CreateEventPayload,
  type EventItem,
  type EventItineraryItem,
  type EventType,
  type TrustedColla,
  type UpdateEventPayload,
} from '@shared';
import { computed, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  initialType?: EventType;
  event?: EventItem | null;
  linkedCollas?: TrustedColla[];
  isSaving?: boolean;
  errorMessage?: string;
}

const props = withDefaults(defineProps<Props>(), {
  initialType: 'trobada',
  event: null,
  linkedCollas: () => [],
  isSaving: false,
  errorMessage: '',
});

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  close: [];
  submit: [payload: CreateEventPayload | UpdateEventPayload];
}>();

const { t } = useI18n();
useModalSystemBars(() => props.isOpen, 'create-event-modal', SYSTEM_BAR_THEMES.profileBars);
const { showErrorToast } = useErrorToast(() => props.errorMessage);

const selectedType = ref<EventType>(props.initialType);

const title = ref('');
const startDate = ref('');
const endDate = ref('');
const attendanceDeadline = ref('');
const location = ref('');
const address = ref('');
const mapUrl = ref('');
const description = ref('');
const itinerary = ref<EventItineraryItem[]>([]);
const selectedCollaIds = ref<number[]>([]);
const isCollasPickerOpen = ref(false);

const posterFile = ref<File | null>(null);
const posterPreviewUrl = ref('');
const removeExistingImage = ref(false);
const itineraryFieldRef = ref<InstanceType<typeof EventItineraryField> | null>(null);

const validatePosterFile = validators.posterFile();

const isEditMode = computed(() => Boolean(props.event));
const isTrobada = computed(() => selectedType.value === 'trobada');
const showLinkedCollasSection = computed(
  () => isTrobada.value && !props.event?.source_colla && props.linkedCollas.length > 0,
);
const selectedCollas = computed(() =>
  props.linkedCollas.filter((colla) => selectedCollaIds.value.includes(colla.id)),
);
const availableCollas = computed(() =>
  props.linkedCollas.filter((colla) => !selectedCollaIds.value.includes(colla.id)),
);

const removeLinkedColla = (collaId: number): void => {
  selectedCollaIds.value = selectedCollaIds.value.filter((id) => id !== collaId);
};

const openLinkedCollasPicker = (): void => {
  if (availableCollas.value.length === 0) return;
  isCollasPickerOpen.value = true;
};

const handleCollasSelected = (addedIds: number[]): void => {
  selectedCollaIds.value = Array.from(new Set([...selectedCollaIds.value, ...addedIds]));
};

const submitButtonLabel = computed(() => {
  if (props.isSaving) {
    return isEditMode.value ? t('events.createModal.saving') : t('events.createModal.submitting');
  }

  return isEditMode.value ? t('common.save') : t('events.createModal.submit');
});

const clearPoster = (markRemoved = false): void => {
  if (posterPreviewUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(posterPreviewUrl.value);
  }
  posterPreviewUrl.value = '';
  posterFile.value = null;

  if (markRemoved && isEditMode.value && props.event?.image) {
    removeExistingImage.value = true;
  }
};

const resetForm = (): void => {
  const targetEvent = props.event;
  clearPoster();
  removeExistingImage.value = false;
  selectedCollaIds.value = [];

  if (targetEvent) {
    selectedType.value = targetEvent.type;
    title.value = targetEvent.title;
    startDate.value = toDateTimeLocalInput(targetEvent.start_date);
    endDate.value = toDateTimeLocalInput(targetEvent.end_date);
    attendanceDeadline.value = toDateTimeLocalInput(targetEvent.attendance_deadline);
    location.value = targetEvent.location;
    address.value = targetEvent.address ?? '';
    mapUrl.value = targetEvent.map_url ?? '';
    description.value = targetEvent.description ?? '';
    itinerary.value = targetEvent.itinerary.map((item) => ({
      time: item.time,
      title: item.title,
      location: item.location ?? '',
    }));
    posterPreviewUrl.value = resolveStorageUrl(targetEvent.image) || '';
    selectedCollaIds.value = [...(targetEvent.shared_colla_ids ?? [])];
    return;
  }

  selectedType.value = props.initialType;
  title.value = '';
  startDate.value = '';
  endDate.value = '';
  attendanceDeadline.value = '';
  location.value = '';
  address.value = '';
  mapUrl.value = '';
  description.value = '';
  itinerary.value = [];
};

watch(
  [() => props.isOpen, () => props.initialType, () => props.event],
  ([open]) => {
    if (open) resetForm();
  },
  { immediate: true },
);

onUnmounted(() => {
  clearPoster();
});

const handleClose = (): void => {
  clearPoster();
  emit('update:isOpen', false);
  emit('close');
};

const handlePosterSelected = async (file: File): Promise<void> => {
  const validationError = validatePosterFile(file);
  if (validationError) {
    showErrorToast(validationError);
    return;
  }

  try {
    clearPoster();
    const optimized = await optimizePosterToWebp(file);
    posterFile.value = optimized.file;
    posterPreviewUrl.value = optimized.previewUrl;
    removeExistingImage.value = false;
  } catch (err: unknown) {
    showErrorToast(err instanceof Error ? err.message : t('events.createModal.createError'));
  }
};

const parseItineraryRow = (item: EventItineraryItem): EventItineraryItem | 'empty' | 'invalid' => {
  const time = item.time.trim();
  const itemTitle = item.title.trim();
  const itemLocation = (item.location ?? '').trim();

  if (time && itemTitle) {
    return { time, title: itemTitle, location: itemLocation || null };
  }

  return [time, itemTitle, itemLocation].some(Boolean) ? 'invalid' : 'empty';
};

const normalizeItinerary = (): EventItineraryItem[] | null => {
  const normalized: EventItineraryItem[] = [];

  for (const item of itinerary.value) {
    const parsed = parseItineraryRow(item);
    if (parsed === 'empty') continue;

    if (parsed === 'invalid') {
      itineraryFieldRef.value?.validate();
      showErrorToast(t('events.createModal.itineraryTimeTitleRequired'));
      return null;
    }

    normalized.push(parsed);
  }

  return normalized;
};

const applyPosterPayload = (payload: UpdateEventPayload): void => {
  if (posterFile.value) {
    payload.image = posterFile.value;
    return;
  }

  if (isEditMode.value && removeExistingImage.value) {
    payload.remove_image = true;
    return;
  }

  if (!isEditMode.value) {
    payload.image = null;
  }
};

const hasRequiredBaseFields = (): boolean => {
  return [title.value, startDate.value, location.value].every((field) => field.trim().length > 0);
};

const buildBasePayload = (): UpdateEventPayload => ({
  type: selectedType.value,
  title: title.value.trim(),
  start_date: startDate.value,
  location: location.value.trim(),
  address: address.value.trim() || null,
  description: description.value.trim() || null,
});

const applyTrobadaFields = (payload: UpdateEventPayload): boolean => {
  const normalizedItinerary = normalizeItinerary();
  if (!normalizedItinerary) return false;

  payload.end_date = endDate.value || null;
  payload.attendance_deadline = attendanceDeadline.value || null;
  payload.map_url = mapUrl.value.trim() || null;
  payload.itinerary = normalizedItinerary;
  if (showLinkedCollasSection.value) {
    payload.trusted_colla_ids = [...selectedCollaIds.value];
  }
  applyPosterPayload(payload);
  return true;
};

const handleSubmit = (): void => {
  if (!hasRequiredBaseFields()) {
    showErrorToast(t('events.createModal.requiredFieldsError'));
    return;
  }

  const payload = buildBasePayload();
  if (isTrobada.value && !applyTrobadaFields(payload)) return;

  emit('submit', payload);
};
</script>

<template>
  <ion-modal :is-open="isOpen" :backdrop-dismiss="!isSaving" class="c-create-event-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="dark" />
    <header class="c-create-event-modal__topbar">
      <button
        type="button"
        class="c-create-event-modal__close-btn"
        data-testid="close-modal-btn"
        :aria-label="t('common.close')"
        :disabled="isSaving"
        @click="handleClose"
      >
        <ion-icon :icon="iconClose" aria-hidden="true" />
      </button>
    </header>

    <ion-content class="c-create-event-modal__content">
      <form class="c-create-event-modal__form-wrap" @submit.prevent="handleSubmit">
        <div class="c-create-event-modal__heading">
          <h2 class="c-create-event-modal__title">
            {{
              isEditMode
                ? t(`events.createModal.types.${selectedType}.editModalTitle`)
                : t(`events.createModal.types.${selectedType}.modalTitle`)
            }}
          </h2>
        </div>

        <section
          class="c-create-event-modal__section c-create-event-modal__section--primary"
          :class="{ 'c-create-event-modal__section--flush-top': isTrobada && Boolean(posterPreviewUrl) }"
        >
          <EventPosterField
            v-if="isTrobada"
            id="create-event-poster"
            :label="t('events.createModal.posterLabel')"
            :preview-url="posterPreviewUrl"
            :disabled="isSaving"
            @select-file="handlePosterSelected"
            @remove="clearPoster(true)"
          />

          <AppInput
            id="create-event-title"
            v-model="title"
            type="text"
            name="title"
            floating-label
            required
            :label="t('events.createModal.titleLabel')"
            :placeholder="t('events.createModal.titlePlaceholder')"
            :disabled="isSaving"
          />

          <AppInput
            id="create-event-start-date"
            v-model="startDate"
            type="datetime-local"
            show-label
            required
            :label="t('events.createModal.startDateLabel')"
            :disabled="isSaving"
          />

          <AppInput
            v-if="isTrobada"
            id="create-event-end-date"
            v-model="endDate"
            type="datetime-local"
            show-label
            :label="t('events.createModal.endDateLabel')"
            :disabled="isSaving"
          />
        </section>

        <section class="c-create-event-modal__section c-create-event-modal__section--light">
          <AppInput
            id="create-event-location"
            v-model="location"
            type="text"
            name="location"
            variant="outline"
            floating-label
            required
            :label="t('events.createModal.locationLabel')"
            :placeholder="t('events.createModal.locationPlaceholder')"
            :disabled="isSaving"
          />

          <AppInput
            id="create-event-address"
            v-model="address"
            type="text"
            name="address"
            variant="outline"
            floating-label
            :label="t('events.createModal.addressLabel')"
            :placeholder="t('events.createModal.addressPlaceholder')"
            :disabled="isSaving"
          />

          <AppInput
            v-if="isTrobada"
            id="create-event-map-url"
            v-model="mapUrl"
            type="text"
            name="map_url"
            variant="outline"
            floating-label
            :label="t('events.createModal.mapUrlLabel')"
            :placeholder="t('events.createModal.mapUrlPlaceholder')"
            :disabled="isSaving"
          />
        </section>

        <section class="c-create-event-modal__section c-create-event-modal__section--dark">
          <AppInput
            id="create-event-description"
            v-model="description"
            type="textarea"
            floating-label
            :rows="3"
            :label="t('events.createModal.descriptionLabel')"
            :placeholder="t('events.createModal.descriptionPlaceholder')"
            :disabled="isSaving"
          />
        </section>

        <section v-if="isTrobada" class="c-create-event-modal__section c-create-event-modal__section--light">
          <EventItineraryField
            ref="itineraryFieldRef"
            v-model="itinerary"
            id-prefix="create-event-itinerary"
            :disabled="isSaving"
          />
        </section>

        <section v-if="isTrobada" class="c-create-event-modal__section c-create-event-modal__section--primary">
          <AppInput
            id="create-event-deadline"
            v-model="attendanceDeadline"
            type="datetime-local"
            show-label
            :label="t('events.createModal.deadlineLabel')"
            :disabled="isSaving"
          />

          <div v-if="showLinkedCollasSection" class="c-create-event-modal__collas" data-testid="linked-collas-section">
            <template v-if="selectedCollas.length > 0">
              <div class="c-create-event-modal__collas-header">
                <h3 class="c-create-event-modal__collas-title">{{ t('events.createModal.linkedCollesLabel') }}</h3>
                <span class="c-create-event-modal__collas-counter" data-testid="selected-linked-collas-count">
                  <strong class="c-create-event-modal__collas-count-value">{{ selectedCollas.length }}</strong>
                  {{ t('adminUsers.linkedColles.counterSuffix') }}
                </span>
              </div>

              <div v-if="availableCollas.length > 0" class="c-create-event-modal__collas-bar">
                <button
                  type="button"
                  class="c-create-event-modal__collas-bar-btn"
                  data-testid="edit-share-collas-btn"
                  :disabled="isSaving"
                  @click="openLinkedCollasPicker"
                >
                  <ion-icon :icon="iconShare" class="c-create-event-modal__collas-bar-icon" aria-hidden="true" />
                  <span>{{ t('events.createModal.linkedCollesAddMoreAction') }}</span>
                </button>
              </div>

              <ul class="c-create-event-modal__collas-list" data-testid="selected-linked-collas-list">
                <li
                  v-for="colla in selectedCollas"
                  :key="colla.id"
                  class="c-create-event-modal__collas-item"
                  :data-testid="`selected-linked-colla-${colla.id}`"
                >
                  <CollaListItem :colla="colla">
                    <template #trailing>
                      <button
                        type="button"
                        class="c-create-event-modal__collas-remove-btn"
                        :aria-label="t('events.createModal.linkedCollesRemoveAriaLabel', { name: colla.name })"
                        :disabled="isSaving"
                        @click="removeLinkedColla(colla.id)"
                      >
                        <ion-icon :icon="iconDelete" aria-hidden="true" />
                      </button>
                    </template>
                  </CollaListItem>
                </li>
              </ul>
            </template>

            <AppButton
              v-else
              type="button"
              variant="outline-light"
              class="c-create-event-modal__collas-trigger"
              data-testid="open-share-collas-btn"
              :disabled="isSaving"
              @click="openLinkedCollasPicker"
            >
              <ion-icon :icon="iconShare" aria-hidden="true" />
              <span>{{ t('events.createModal.linkedCollesAction') }}</span>
            </AppButton>
          </div>
        </section>

        <footer class="c-create-event-modal__footer">
          <button
            type="button"
            class="c-create-event-modal__cancel-btn"
            data-testid="create-event-cancel-btn"
            :disabled="isSaving"
            @click="handleClose"
          >
            {{ t('common.cancel') }}
          </button>

          <button
            type="submit"
            class="c-create-event-modal__submit-btn"
            data-testid="create-event-submit-btn"
            :disabled="isSaving"
          >
            <ion-spinner v-if="isSaving" name="crescent" />
            <ion-icon v-else :icon="iconCheck" aria-hidden="true" />
            <span>{{ submitButtonLabel }}</span>
          </button>
        </footer>
      </form>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>

  <SelectLinkedCollasModal
    v-model:is-open="isCollasPickerOpen"
    :collas="availableCollas"
    @confirm="handleCollasSelected"
  />
</template>

<style lang="scss" src="./CreateEventModal.scss"></style>

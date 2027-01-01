<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import {
  formatAttendeesClipboardText,
  formatEventDateParts,
  iconClose,
  iconContentCopy,
  iconLocationOnFilled,
  iconRemove,
  splitEventLocation,
  type EventAttendeeSummary,
  type EventItem,
  locale,
  t,
} from '@shared';
import { computed, nextTick, ref, watch } from 'vue';

interface Props {
  isOpen: boolean;
  event: EventItem | null;
  step?: 'confirm' | 'success';
  isSubmitting?: boolean;
  initialAttendeesLimit?: number;
}

const props = withDefaults(defineProps<Props>(), {
  step: 'confirm',
  isSubmitting: false,
  initialAttendeesLimit: 6,
});

const emit = defineEmits<{
  close: [];
  confirm: [event: EventItem, companionsCount: number];
  'copy-attendees': [summary: string];
}>();

const { user } = useAuth();
useModalSystemBars(() => props.isOpen, 'attendance-confirm-modal', SYSTEM_BAR_THEMES.lightTopDarkBottomBars);

interface CompanionRow {
  id: number;
  name: string;
}

let nextCompanionId = 0;

const companions = ref<CompanionRow[]>([]);
const companionListRef = ref<HTMLUListElement | null>(null);
const showAllAttendees = ref(false);

const resetLocalState = (): void => {
  companions.value = [];
  showAllAttendees.value = false;
};

watch(
  () => [props.isOpen, props.event?.id, props.step] as const,
  ([isOpen, , step], prev) => {
    const wasOpen = prev?.[0] ?? false;
    const prevEventId = prev?.[1];
    if (isOpen && (!wasOpen || props.event?.id !== prevEventId) && step === 'confirm') {
      resetLocalState();
    }
    if (step === 'success') showAllAttendees.value = false;
  },
);

const dateParts = computed(() =>
  props.event
    ? formatEventDateParts(props.event.start_date, locale.value)
    : { dayNumber: '--', monthName: '', time: '--:--' },
);

const locationParts = computed(() =>
  props.event ? splitEventLocation(props.event.location, props.event.address) : { town: '', address: '' },
);

const userDisplayName = computed(() => [user.value?.name, user.value?.surname].filter(Boolean).join(' '));

const allAttendees = computed<EventAttendeeSummary[]>(() => props.event?.attendees ?? []);

const hasMoreAttendees = computed(() => allAttendees.value.length > props.initialAttendeesLimit);

const isAttendeesExpanded = computed(() => showAllAttendees.value && hasMoreAttendees.value);

const visibleAttendees = computed(() =>
  isAttendeesExpanded.value ? allAttendees.value : allAttendees.value.slice(0, props.initialAttendeesLimit),
);

const addCompanionRow = async (): Promise<void> => {
  companions.value = [...companions.value, { id: ++nextCompanionId, name: '' }];
  await nextTick();
  const inputs = companionListRef.value?.querySelectorAll<HTMLInputElement>('input');
  inputs?.[inputs.length - 1]?.focus();
};

const removeCompanion = (index: number): void => {
  companions.value = companions.value.filter((_, idx) => idx !== index);
};

const handleConfirm = (): void => {
  if (!props.event || props.isSubmitting) return;
  emit('confirm', props.event, companions.value.length);
};

const copyAttendeesList = async (): Promise<void> => {
  const text = formatAttendeesClipboardText(allAttendees.value);

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  }

  emit('copy-attendees', text);
};
</script>

<template>
  <ion-modal
    :is-open="isOpen && !!event"
    class="c-attendance-confirm-modal"
    aria-labelledby="attendance-confirm-modal-title"
    @did-dismiss="emit('close')"
  >
    <SafeAreaStrip position="top" variant="light" />

    <ion-content class="c-attendance-confirm-modal__content">
      <div v-if="event" class="c-attendance-confirm-modal__inner">
        <header class="c-attendance-confirm-modal__topbar">
          <button
            type="button"
            class="c-attendance-confirm-modal__close-btn"
            data-testid="close-confirm-modal-btn"
            :aria-label="t('common.close')"
            @click="emit('close')"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <div class="c-attendance-confirm-modal__summary">
          <time :datetime="event.start_date" class="c-attendance-confirm-modal__date">
            <span class="c-attendance-confirm-modal__day">{{ dateParts.dayNumber }}</span>
            <span class="c-attendance-confirm-modal__date-meta">
              <span class="c-attendance-confirm-modal__time">{{ dateParts.time }}h</span>
              <span class="c-attendance-confirm-modal__month">{{ dateParts.monthName }}</span>
            </span>
          </time>

          <div class="c-attendance-confirm-modal__location">
            <ion-icon
              :icon="iconLocationOnFilled"
              class="c-attendance-confirm-modal__location-icon"
              aria-hidden="true"
            />
            <span class="c-attendance-confirm-modal__location-text">
              <strong>{{ locationParts.town }}</strong
              ><template v-if="locationParts.address">, {{ locationParts.address }}</template>
            </span>
          </div>
        </div>

        <section
          class="c-attendance-confirm-modal__heading-section"
          :class="{ 'c-attendance-confirm-modal__heading-section--success': step === 'success' }"
        >
          <i18n-t
            v-if="step === 'confirm'"
            id="attendance-confirm-modal-title"
            keypath="events.confirmModal.question"
            tag="h2"
            class="c-attendance-confirm-modal__title"
          >
            <template #event>
              <span class="c-attendance-confirm-modal__event-title">{{ event.title }}</span>
            </template>
          </i18n-t>

          <template v-else>
            <h2 id="attendance-confirm-modal-title" class="c-attendance-confirm-modal__title">
              {{ t('events.confirmModal.successTitle') }}
            </h2>
            <p class="c-attendance-confirm-modal__subtitle" data-testid="confirm-success-count">
              {{ t('events.confirmModal.willAttendPrefix') }}
              <strong>{{ event.attendees_count }}</strong>
              {{ t('events.confirmModal.peopleLabel') }}
            </p>
          </template>
        </section>

        <section
          class="c-attendance-confirm-modal__body"
          :class="{ 'c-attendance-confirm-modal__body--primary': step === 'success' }"
        >
          <template v-if="step === 'confirm'">
            <div class="c-attendance-confirm-modal__user-row">
              <UserAvatar :src="user?.avatar" :alt="userDisplayName" size="sm" />
              <span class="c-attendance-confirm-modal__user-name">
                <strong>{{ user?.name }}</strong
                >{{ user?.surname ? ` ${user.surname}` : '' }}
                <span v-if="companions.length > 0" class="c-attendance-confirm-modal__companions-badge">
                  + {{ companions.length }}
                </span>
              </span>
            </div>

            <div class="c-attendance-confirm-modal__companions-wrapper">
              <ul
                v-if="companions.length > 0"
                ref="companionListRef"
                class="c-attendance-confirm-modal__companions-list"
              >
                <li
                  v-for="(companion, index) in companions"
                  :key="companion.id"
                  class="c-attendance-confirm-modal__companion-item"
                >
                  <input
                    v-model="companion.name"
                    type="text"
                    class="c-attendance-confirm-modal__companion-input"
                    data-testid="companion-name-input"
                    :placeholder="t('events.confirmModal.companionPlaceholder')"
                    :aria-label="t('events.confirmModal.companionPlaceholder')"
                  />
                  <button
                    type="button"
                    class="c-attendance-confirm-modal__remove-companion-btn"
                    data-testid="remove-companion-btn"
                    :aria-label="
                      t('events.confirmModal.removeCompanionAriaLabel', { name: companion.name || `#${index + 1}` })
                    "
                    @click="removeCompanion(index)"
                  >
                    <ion-icon :icon="iconRemove" aria-hidden="true" />
                  </button>
                </li>
              </ul>

              <button
                type="button"
                class="c-attendance-confirm-modal__add-companion-btn"
                data-testid="add-companion-btn"
                @click="addCompanionRow"
              >
                {{ t('events.confirmModal.addCompanions') }}
              </button>
            </div>
          </template>

          <template v-else>
            <button
              v-if="allAttendees.length > 0"
              type="button"
              class="c-attendance-confirm-modal__copy-btn"
              data-testid="confirm-copy-attendees-btn"
              :aria-label="t('events.confirmModal.copyAttendeesAriaLabel')"
              @click="copyAttendeesList"
            >
              <ion-icon :icon="iconContentCopy" aria-hidden="true" />
            </button>

            <ul
              class="c-attendance-confirm-modal__attendees"
              :class="{ 'c-attendance-confirm-modal__attendees--expanded': isAttendeesExpanded }"
            >
              <li v-for="attendee in visibleAttendees" :key="attendee.id" class="c-attendance-confirm-modal__attendee">
                <UserAvatar
                  :src="attendee.avatar"
                  :alt="attendee.name || t('profile.header.defaultAvatarAlt')"
                  size="sm"
                />
                <span class="c-attendance-confirm-modal__attendee-name">
                  <strong>{{ attendee.name }}</strong
                  >{{ attendee.surname ? ` ${attendee.surname}` : '' }}
                  <span v-if="attendee.companions_count > 0" class="c-attendance-confirm-modal__companions-badge">
                    + {{ attendee.companions_count }}
                  </span>
                </span>
              </li>
            </ul>

            <button
              v-if="hasMoreAttendees"
              type="button"
              class="c-attendance-confirm-modal__full-list-btn"
              data-testid="confirm-toggle-full-attendees-btn"
              :aria-expanded="isAttendeesExpanded"
              @click="showAllAttendees = !showAllAttendees"
            >
              {{ isAttendeesExpanded ? t('events.confirmModal.showLessList') : t('events.confirmModal.fullList') }}
            </button>
          </template>
        </section>

        <ModalActionFooter
          v-if="step === 'confirm'"
          variant="light"
          layout="column"
          submit-type="button"
          :submit-label="t('events.confirmModal.confirm')"
          :is-loading="isSubmitting"
          cancel-test-id="confirm-modal-cancel-btn"
          submit-test-id="confirm-modal-submit-btn"
          @cancel="emit('close')"
          @submit="handleConfirm"
        />

        <ModalActionFooter
          v-else
          variant="light"
          layout="column"
          submit-type="button"
          submit-icon=""
          hide-cancel
          :submit-label="t('events.confirmModal.accept')"
          submit-test-id="confirm-modal-accept-btn"
          @submit="emit('close')"
        />
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="primary" />
  </ion-modal>
</template>

<style lang="scss" src="./AttendanceConfirmModal.scss"></style>

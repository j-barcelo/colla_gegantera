<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import {
  EventDetailView,
  iconClose,
  iconDelete,
  iconEdit,
  iconMoreVert,
  type AttendanceStatus,
  type EventItem,
} from '@shared';
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  event: EventItem | null;
  canManage?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  canManage: false,
});

useModalSystemBars(() => props.isOpen, 'event-detail-modal', SYSTEM_BAR_THEMES.profileBars);

const emit = defineEmits<{
  close: [];
  edit: [event: EventItem];
  delete: [event: EventItem];
  'update-status': [event: EventItem, status: AttendanceStatus];
  'copy-attendees': [summary: string];
}>();

const { t, locale } = useI18n();
const isActionsOpen = ref(false);

const closeActions = (): void => {
  isActionsOpen.value = false;
};

const toggleActions = (): void => {
  isActionsOpen.value = !isActionsOpen.value;
};

const handleClose = (): void => {
  closeActions();
  emit('close');
};

const handleEdit = (): void => {
  if (!props.event) return;
  closeActions();
  emit('edit', props.event);
};

const handleDelete = (): void => {
  if (!props.event) return;
  closeActions();
  emit('delete', props.event);
};

watch(
  () => props.isOpen,
  (open) => {
    if (!open) closeActions();
  },
);
</script>

<template>
  <ion-modal :is-open="isOpen && !!event" class="c-event-detail-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="dark" />
    <header class="c-event-detail-modal__topbar">
      <div v-if="canManage && event" class="c-event-detail-modal__actions-wrap">
        <div
          v-if="isActionsOpen"
          class="c-event-detail-modal__menu-backdrop"
          data-testid="event-actions-backdrop"
          @click="closeActions"
        />

        <button
          type="button"
          class="c-event-detail-modal__more-btn"
          data-testid="event-actions-btn"
          :aria-expanded="isActionsOpen"
          :aria-label="t('events.detailModal.actionsAriaLabel')"
          @click="toggleActions"
        >
          <ion-icon :icon="iconMoreVert" aria-hidden="true" />
        </button>

        <div
          v-if="isActionsOpen"
          class="c-event-detail-modal__actions-menu"
          role="menu"
          data-testid="event-actions-menu"
        >
          <button
            type="button"
            role="menuitem"
            class="c-event-detail-modal__action-item"
            data-testid="edit-event-btn"
            @click="handleEdit"
          >
            <ion-icon :icon="iconEdit" aria-hidden="true" />
            <span>{{ t('common.edit') }}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            class="c-event-detail-modal__action-item c-event-detail-modal__action-item--danger"
            data-testid="delete-event-btn"
            @click="handleDelete"
          >
            <ion-icon :icon="iconDelete" aria-hidden="true" />
            <span>{{ t('common.delete') }}</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        class="c-event-detail-modal__close-btn"
        data-testid="close-event-detail-btn"
        :aria-label="t('common.close')"
        @click="handleClose"
      >
        <ion-icon :icon="iconClose" aria-hidden="true" />
      </button>
    </header>

    <ion-content class="c-event-detail-modal__content">
      <EventDetailView
        v-if="event"
        :event="event"
        :locale="locale"
        :show-attendance="true"
        @update-status="(targetEvent, status) => emit('update-status', targetEvent, status)"
        @copy-attendees="emit('copy-attendees', $event)"
      />
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>
</template>

<style lang="scss" src="./EventDetailModal.scss"></style>

<script setup lang="ts">
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { EventDetailView, iconClose, type EventItem } from '@shared';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  event: EventItem | null;
}

defineProps<Props>();

const emit = defineEmits<{
  close: [];
  'toggle-status': [event: EventItem];
  'copy-attendees': [summary: string];
}>();

const { t, locale } = useI18n();
</script>

<template>
  <ion-modal :is-open="isOpen && !!event" class="c-event-detail-modal" @did-dismiss="emit('close')">
    <header class="c-event-detail-modal__topbar">
      <button
        type="button"
        class="c-event-detail-modal__close-btn"
        data-testid="close-event-detail-btn"
        :aria-label="t('common.close')"
        @click="emit('close')"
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
        @toggle-status="emit('toggle-status', $event)"
        @copy-attendees="emit('copy-attendees', $event)"
      />
    </ion-content>
  </ion-modal>
</template>

<style lang="scss" src="./EventDetailModal.scss"></style>

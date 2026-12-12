<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { AppButton, AttendanceToggle, iconLocationOn, iconSchedule, type AttendanceStatus } from '@shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  title: string;
  dayNumber: string | number;
  monthName: string;
  location: string;
  time: string;
  status?: AttendanceStatus;
  confirmed?: boolean;
  attendeesCount?: number;
  carriersCount?: number;
  musiciansCount?: number;
}

const props = withDefaults(defineProps<Props>(), {
  status: undefined,
  confirmed: false,
  attendeesCount: 0,
  carriersCount: 0,
  musiciansCount: 0,
});

const emit = defineEmits<{
  (e: 'click'): void;
  (e: 'click-details'): void;
  (e: 'update-status', status: AttendanceStatus): void;
}>();

const { t } = useI18n();
const isChoosing = ref(false);

const effectiveStatus = computed<AttendanceStatus>(() => props.status ?? (props.confirmed ? 'confirmed' : 'pending'));
</script>

<template>
  <article class="c-event-card" @click="emit('click')">
    <h2 class="c-event-card__title">{{ title }}</h2>

    <div class="c-event-card__main">
      <AttendanceToggle
        v-model:choosing="isChoosing"
        :status="effectiveStatus"
        @select-status="emit('update-status', $event)"
      />

      <div v-if="!isChoosing" class="c-event-card__date">
        <span class="c-event-card__day">{{ dayNumber }}</span>
        <span class="c-event-card__month">{{ monthName }}</span>
      </div>

      <div class="c-event-card__meta">
        <div class="c-event-card__meta-item">
          <ion-icon :icon="iconLocationOn" aria-hidden="true" />
          <span>{{ location }}</span>
        </div>
        <div class="c-event-card__meta-item">
          <ion-icon :icon="iconSchedule" aria-hidden="true" />
          <span>{{ time }}</span>
        </div>
      </div>
    </div>

    <div class="c-event-card__footer">
      <div class="c-event-card__attendance">
        <p class="c-event-card__count">
          {{ t('events.attendeesCount') }} <strong>{{ t('events.peopleCount', { count: attendeesCount }) }}</strong>
        </p>
        <p class="c-event-card__roles">
          {{ t('events.rolesSummary', { carriers: carriersCount, musicians: musiciansCount }) }}
        </p>
      </div>

      <AppButton
        type="button"
        variant="outline-light"
        class="c-event-card__details-btn"
        data-testid="event-details-btn"
        :aria-label="t('events.detailsAriaLabel')"
        @click.stop="emit('click-details')"
      >
        {{ t('events.detailsButton') }}
      </AppButton>
    </div>
  </article>
</template>

<style lang="scss" src="./EventCard.scss"></style>

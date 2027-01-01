<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { AppButton, AttendanceToggle, iconLocationOn, iconSchedule, type AttendanceStatus, t } from '@shared';
import { computed, ref } from 'vue';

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

const isChoosing = ref(false);

const effectiveStatus = computed<AttendanceStatus>(() => props.status ?? (props.confirmed ? 'confirmed' : 'pending'));
</script>

<template>
  <article class="c-event-card" :class="{ 'c-event-card--choosing': isChoosing }" @click="emit('click')">
    <h2 class="c-event-card__title">{{ title }}</h2>

    <div class="c-event-card__main">
      <div class="c-event-card__toggle">
        <AttendanceToggle
          v-model:choosing="isChoosing"
          :status="effectiveStatus"
          @select-status="emit('update-status', $event)"
        />
      </div>

      <div class="c-event-card__when-where">
        <time class="c-event-card__date">
          <span class="c-event-card__day">{{ dayNumber }}</span>
          <span class="c-event-card__month">{{ monthName }}</span>
        </time>

        <div class="c-event-card__meta">
          <div class="c-event-card__meta-item">
            <ion-icon :icon="iconLocationOn" aria-hidden="true" />
            <span>{{ location }}</span>
          </div>
          <div class="c-event-card__meta-item">
            <ion-icon :icon="iconSchedule" aria-hidden="true" />
            <time>{{ time }}</time>
          </div>
        </div>
      </div>
    </div>

    <footer class="c-event-card__footer">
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
    </footer>
  </article>
</template>

<style lang="scss" src="./EventCard.scss"></style>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { AppButton, iconCheck, iconLocationOn, iconRemove, iconSchedule } from '@shared';
import { useI18n } from 'vue-i18n';

interface Props {
  title: string;
  dayNumber: string | number;
  monthName: string;
  location: string;
  time: string;
  confirmed?: boolean;
  attendeesCount?: number;
  carriersCount?: number;
  musiciansCount?: number;
}

withDefaults(defineProps<Props>(), {
  confirmed: false,
  attendeesCount: 0,
  carriersCount: 0,
  musiciansCount: 0,
});

const emit = defineEmits<{
  (e: 'click'): void;
  (e: 'click-details'): void;
  (e: 'toggle-status'): void;
}>();

const { t } = useI18n();
</script>

<template>
  <article class="c-event-card" @click="emit('click')">
    <h2 class="c-event-card__title">{{ title }}</h2>

    <div class="c-event-card__main">
      <button
        type="button"
        class="c-event-card__status"
        :class="confirmed ? 'c-event-card__status--confirmed' : 'c-event-card__status--pending'"
        data-testid="attendance-toggle-btn"
        :aria-pressed="confirmed"
        :aria-label="
          confirmed
            ? t('events.confirmedAriaLabel')
            : t('events.pendingAriaLabel')
        "
        @click.stop="emit('toggle-status')"
      >
        <ion-icon
          v-if="confirmed"
          class="c-event-card__check-icon"
          :icon="iconCheck"
          aria-hidden="true"
        />
        <ion-icon
          v-else
          class="c-event-card__dash-icon"
          :icon="iconRemove"
          aria-hidden="true"
        />
      </button>

      <div class="c-event-card__date">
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

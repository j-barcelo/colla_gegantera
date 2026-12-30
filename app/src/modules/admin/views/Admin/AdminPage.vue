<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import SettingsSelectRow from '@/core/components/SettingsSelectRow/SettingsSelectRow.vue';
import { slideFromLeftTransition } from '@/core/utils/pageTransitions';
import AdminUsersSection from '@/modules/admin/components/AdminUsersSection/AdminUsersSection.vue';
import EditBrandingModal from '@/modules/admin/components/EditBrandingModal/EditBrandingModal.vue';
import LinkedCollesModal from '@/modules/admin/components/LinkedCollesModal/LinkedCollesModal.vue';
import { createGesture, IonContent, IonPage, useIonRouter } from '@ionic/vue';
import {
  ApiError,
  pathChevronRight,
  t,
  useBranding,
  useLocales,
  useNotification,
  type SelectOption,
  type UpdateBrandingPayload,
} from '@shared';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';

const ionRouter = useIonRouter();
const { branding, isLoading: isSavingBranding, updateBranding } = useBranding();
const { availableLocales, defaultLocale, isLoading: isSavingLocale, updateDefaultLocale } = useLocales();
const { notify } = useNotification();

const localeOptions = computed<SelectOption[]>(() =>
  availableLocales.value.map((item) => ({
    value: item.code,
    label: item.name,
  })),
);

const handleDefaultLocaleChange = async (nextLocale: string): Promise<void> => {
  if (!nextLocale || nextLocale === defaultLocale.value) return;

  try {
    await updateDefaultLocale(nextLocale);
    notify({
      title: t('adminUsers.locale.updatedTitle'),
      message: t('adminUsers.locale.updatedMessage'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    notify({
      title: t('adminUsers.locale.updatedTitle'),
      message: err instanceof Error ? err.message : t('adminUsers.locale.updateError'),
      variant: 'danger',
    });
  }
};

const pageRef = ref<InstanceType<typeof IonPage> | null>(null);
const isUsersModalOpen = ref(false);
const isBrandingModalOpen = ref(false);
const isLinkedCollesModalOpen = ref(false);
const brandingModalError = ref('');
const isModalOpen = computed(
  () => isUsersModalOpen.value || isBrandingModalOpen.value || isLinkedCollesModalOpen.value,
);

const handleGoBack = (): void => {
  ionRouter.navigate('/tabs/home', 'back', 'pop', slideFromLeftTransition);
};

const openBrandingModal = (): void => {
  brandingModalError.value = '';
  isBrandingModalOpen.value = true;
};

const closeBrandingModal = (): void => {
  isBrandingModalOpen.value = false;
  brandingModalError.value = '';
};

const handleSaveBranding = async (payload: UpdateBrandingPayload): Promise<void> => {
  brandingModalError.value = '';
  try {
    await updateBranding(payload);
    isBrandingModalOpen.value = false;
    notify({
      title: t('adminUsers.branding.updatedTitle'),
      message: t('adminUsers.branding.updatedMessage'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    if (err instanceof ApiError && err.errors) {
      const firstError = Object.values(err.errors)[0]?.[0];
      if (firstError) {
        brandingModalError.value = firstError;
        return;
      }
    }
    brandingModalError.value = err instanceof Error ? err.message : t('feedback.brandingUpdateError');
  }
};

let backGesture: ReturnType<typeof createGesture> | null = null;

onMounted(async () => {
  await nextTick();
  const pageEl = (pageRef.value as unknown as { $el?: HTMLElement })?.$el ?? (pageRef.value as unknown as HTMLElement);
  if (pageEl) {
    backGesture = createGesture({
      el: pageEl,
      gestureName: 'swipe-back-from-admin',
      direction: 'x',
      threshold: 20,
      gesturePriority: 40,
      onEnd: (detail) => {
        // El dit es mou cap a l'esquerra (deltaX negatiu)
        if ((detail.deltaX < -70 || (detail.deltaX < -30 && detail.velocityX < -0.3)) && !isModalOpen.value) {
          handleGoBack();
        }
      },
    });
    backGesture.enable();
  }
});

onUnmounted(() => {
  backGesture?.destroy();
});
</script>

<template>
  <ion-page ref="pageRef" class="c-admin-page">
    <SafeAreaStrip position="top" variant="light" />

    <ion-content class="c-admin-page__content">
      <AdminUsersSection @modal-open="isUsersModalOpen = $event" @back="handleGoBack" />

      <section class="c-admin-page__settings" aria-labelledby="admin-settings-heading">
        <h2 id="admin-settings-heading" class="c-admin-page__settings-title">
          {{ t('adminUsers.settingsTitle') }}
        </h2>

        <ul class="c-admin-page__settings-list">
          <li class="c-admin-page__settings-item">
            <button
              type="button"
              class="c-admin-page__settings-row"
              data-testid="open-branding-modal-btn"
              @click="openBrandingModal"
            >
              <span class="c-admin-page__settings-label">{{ t('adminUsers.branding.editAction') }}</span>
              <svg class="c-admin-page__settings-chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
                <path :d="pathChevronRight" />
              </svg>
            </button>
          </li>

          <li class="c-admin-page__settings-item">
            <button
              type="button"
              class="c-admin-page__settings-row"
              data-testid="open-linked-colles-modal-btn"
              @click="isLinkedCollesModalOpen = true"
            >
              <span class="c-admin-page__settings-label">{{ t('adminUsers.linkedColles.manageAction') }}</span>
              <svg class="c-admin-page__settings-chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
                <path :d="pathChevronRight" />
              </svg>
            </button>
          </li>

          <li v-if="localeOptions.length > 0" class="c-admin-page__settings-item">
            <SettingsSelectRow
              id="admin-default-locale-select"
              :model-value="defaultLocale"
              :options="localeOptions"
              :label="t('adminUsers.locale.label')"
              variant="light"
              :disabled="isSavingLocale"
              data-testid="admin-default-locale-select"
              @update:model-value="handleDefaultLocaleChange"
            />
          </li>
        </ul>
      </section>
    </ion-content>

    <EditBrandingModal
      v-model:is-open="isBrandingModalOpen"
      :branding="branding"
      :is-saving="isSavingBranding"
      :error-message="brandingModalError"
      @close="closeBrandingModal"
      @save="handleSaveBranding"
    />

    <LinkedCollesModal v-model:is-open="isLinkedCollesModalOpen" />

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-page>
</template>

<style lang="scss" src="./AdminPage.scss"></style>

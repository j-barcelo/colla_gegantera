<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import SettingsSelectRow from '@/core/components/SettingsSelectRow/SettingsSelectRow.vue';
import { slideFromLeftTransition } from '@/core/utils/pageTransitions';
import AdminUsersSection from '@/modules/admin/components/AdminUsersSection/AdminUsersSection.vue';
import EditBrandingModal from '@/modules/admin/components/EditBrandingModal/EditBrandingModal.vue';
import LinkedCollesModal from '@/modules/admin/components/LinkedCollesModal/LinkedCollesModal.vue';
import { createGesture, IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/vue';
import {
  AppButton,
  extractApiError,
  iconPersonAdd,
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

const activeTab = ref<'users' | 'settings'>('users');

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
const adminUsersSectionRef = ref<InstanceType<typeof AdminUsersSection> | null>(null);
const isUsersModalOpen = ref(false);
const isBrandingModalOpen = ref(false);
const isLinkedCollesModalOpen = ref(false);
const brandingModalError = ref('');
const isModalOpen = computed(
  () => isUsersModalOpen.value || isBrandingModalOpen.value || isLinkedCollesModalOpen.value,
);

const handleDesktopAddUser = (): void => {
  adminUsersSectionRef.value?.openAddUserModal();
};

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
    brandingModalError.value = extractApiError(err, t('feedback.brandingUpdateError'));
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
      <div class="c-admin-page__layout">
        <nav class="c-admin-page__subnav" :aria-label="t('navigation.admin')">
          <button
            type="button"
            class="c-admin-page__subnav-item"
            :class="{ 'c-admin-page__subnav-item--active': activeTab === 'users' }"
            :aria-current="activeTab === 'users' ? 'page' : undefined"
            data-testid="admin-tab-users"
            @click="activeTab = 'users'"
          >
            {{ t('adminUsers.title') }}
          </button>

          <button
            type="button"
            class="c-admin-page__subnav-item"
            :class="{ 'c-admin-page__subnav-item--active': activeTab === 'settings' }"
            :aria-current="activeTab === 'settings' ? 'page' : undefined"
            data-testid="admin-tab-settings"
            @click="activeTab = 'settings'"
          >
            {{ t('adminUsers.collaSettingsTab') }}
          </button>
        </nav>

        <main class="c-admin-page__main">
          <AdminUsersSection
            ref="adminUsersSectionRef"
            class="c-admin-page__users-col"
            :class="{ 'c-admin-page__panel--hidden-desktop': activeTab !== 'users' }"
            @modal-open="isUsersModalOpen = $event"
            @back="handleGoBack"
          />

          <section
            class="c-admin-page__settings"
            :class="{ 'c-admin-page__panel--hidden-desktop': activeTab !== 'settings' }"
            aria-labelledby="admin-settings-heading"
          >
            <h2 id="admin-settings-heading" class="c-admin-page__settings-title">
              <span class="c-admin-page__settings-title-mobile">{{ t('adminUsers.settingsTitle') }}</span>
              <span class="c-admin-page__settings-title-desktop">{{ t('adminUsers.collaSettingsTab') }}</span>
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
                  <svg
                    class="c-admin-page__settings-chevron"
                    viewBox="0 -960 960 960"
                    fill="currentColor"
                    aria-hidden="true"
                  >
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
                  <svg
                    class="c-admin-page__settings-chevron"
                    viewBox="0 -960 960 960"
                    fill="currentColor"
                    aria-hidden="true"
                  >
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
        </main>

        <aside v-if="activeTab === 'users'" class="c-admin-page__aside" :aria-label="t('adminUsers.addUser')">
          <AppButton
            type="button"
            variant="outline-dark"
            class="c-admin-page__aside-btn"
            data-testid="desktop-add-user-btn"
            @click="handleDesktopAddUser"
          >
            <ion-icon :icon="iconPersonAdd" class="c-admin-page__aside-btn-icon" aria-hidden="true" />
            <span>{{ t('adminUsers.addUser') }}</span>
          </AppButton>
        </aside>
      </div>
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

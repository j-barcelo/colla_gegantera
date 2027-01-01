<script setup lang="ts">
import CollaListItem from '@/core/components/CollaListItem/CollaListItem.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import ConnectCollaLinkModal from '@/modules/admin/components/ConnectCollaLinkModal/ConnectCollaLinkModal.vue';
import LinkInvitationModal from '@/modules/admin/components/LinkInvitationModal/LinkInvitationModal.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { alertController, IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/vue';
import {
  AppButton,
  AppToggle,
  extractApiError,
  iconAdd,
  iconClose,
  iconDelete,
  useNotification,
  useTrustedCollas,
  type TrustedColla,
  t,
} from '@shared';
import { ref, watch } from 'vue';

interface Props {
  isOpen: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
}>();

const { notify } = useNotification();
useModalSystemBars(() => props.isOpen, 'linked-colles-modal', SYSTEM_BAR_THEMES.lightBars);

const {
  trustedCollas,
  collaLinksEnabled,
  isLoading,
  fetchTrustedCollas,
  refreshTrustedCollas,
  updateCollaLinksEnabled,
  unlinkTrustedColla,
} = useTrustedCollas();

const isFabMenuOpen = ref(false);
const isConnectModalOpen = ref(false);
const isInvitationModalOpen = ref(false);
const isUpdatingSettings = ref(false);
const updatingCollaId = ref<number | null>(null);

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      isFabMenuOpen.value = false;
      void fetchTrustedCollas()
        .then(() => {
          if (collaLinksEnabled.value && trustedCollas.value.length > 0) {
            void refreshTrustedCollas().catch(() => undefined);
          }
        })
        .catch(() => {
          notify({ variant: 'danger', message: t('adminUsers.linkedColles.genericError') });
        });
    } else {
      isFabMenuOpen.value = false;
      isConnectModalOpen.value = false;
      isInvitationModalOpen.value = false;
    }
  },
  { immediate: true },
);

const handleClose = (): void => {
  isFabMenuOpen.value = false;
  emit('update:isOpen', false);
};

const openInvitationModal = (): void => {
  isFabMenuOpen.value = false;
  isInvitationModalOpen.value = true;
};

const openConnectModal = (): void => {
  isFabMenuOpen.value = false;
  isConnectModalOpen.value = true;
};

const handleToggleCollaLinks = async (enabled: boolean): Promise<void> => {
  isUpdatingSettings.value = true;
  if (!enabled) isFabMenuOpen.value = false;

  try {
    await updateCollaLinksEnabled(enabled);
    notify({ variant: 'primary', message: t('adminUsers.linkedColles.settingsUpdatedSuccess') });
  } catch (err: unknown) {
    notify({ variant: 'danger', message: extractApiError(err, t('adminUsers.linkedColles.genericError')) });
  } finally {
    isUpdatingSettings.value = false;
  }
};

const handleUnlink = async (colla: TrustedColla): Promise<void> => {
  const alert = await alertController.create({
    header: t('adminUsers.linkedColles.unlinkConfirmHeader'),
    message: t('adminUsers.linkedColles.unlinkConfirmMessage', { name: colla.name }),
    buttons: [
      { text: t('common.cancel'), role: 'cancel' },
      {
        text: t('adminUsers.linkedColles.unlinkAction'),
        role: 'destructive',
        handler: async () => {
          updatingCollaId.value = colla.id;
          try {
            await unlinkTrustedColla(colla.id);
            notify({ variant: 'primary', message: t('adminUsers.linkedColles.unlinkedSuccess') });
          } catch (err: unknown) {
            notify({ variant: 'danger', message: extractApiError(err, t('adminUsers.linkedColles.genericError')) });
          } finally {
            updatingCollaId.value = null;
          }
        },
      },
    ],
  });

  await alert.present();
};
</script>

<template>
  <ion-modal
    :is-open="isOpen"
    class="c-linked-colles-modal"
    aria-labelledby="linked-colles-modal-title"
    @did-dismiss="handleClose"
  >
    <SafeAreaStrip position="top" variant="light" />

    <ion-content class="c-linked-colles-modal__content">
      <div class="c-linked-colles-modal__inner">
        <header class="c-linked-colles-modal__header">
          <div class="c-linked-colles-modal__header-top">
            <h2 id="linked-colles-modal-title" class="c-linked-colles-modal__title">
              {{ t('adminUsers.linkedColles.modalTitle') }}
            </h2>

            <div v-if="collaLinksEnabled" class="c-linked-colles-modal__desktop-action">
              <div
                v-if="isFabMenuOpen"
                class="c-linked-colles-modal__desktop-backdrop"
                aria-hidden="true"
                @click="isFabMenuOpen = false"
              />

              <AppButton
                type="button"
                variant="outline-dark"
                class="c-linked-colles-modal__desktop-trigger"
                data-testid="linked-colles-desktop-add-btn"
                :aria-expanded="isFabMenuOpen"
                @click="isFabMenuOpen = !isFabMenuOpen"
              >
                <ion-icon :icon="isFabMenuOpen ? iconClose : iconAdd" aria-hidden="true" />
                <span>{{ t('adminUsers.linkedColles.linkCollaAction') }}</span>
              </AppButton>

              <Transition
                enter-active-class="c-linked-colles-modal__desktop-menu--animating"
                leave-active-class="c-linked-colles-modal__desktop-menu--animating"
                enter-from-class="c-linked-colles-modal__desktop-menu--hidden"
                leave-to-class="c-linked-colles-modal__desktop-menu--hidden"
              >
                <div
                  v-if="isFabMenuOpen"
                  class="c-linked-colles-modal__desktop-menu"
                  role="menu"
                  data-testid="linked-colles-desktop-menu"
                  :aria-label="t('adminUsers.linkedColles.fabMenuAriaLabel')"
                >
                  <button
                    type="button"
                    role="menuitem"
                    class="c-linked-colles-modal__desktop-option"
                    data-testid="desktop-open-invitation-modal-btn"
                    @click="openInvitationModal"
                  >
                    <span>{{ t('adminUsers.linkedColles.fabGenerateCode') }}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="c-linked-colles-modal__desktop-option"
                    data-testid="desktop-open-connect-colla-btn"
                    @click="openConnectModal"
                  >
                    <span>{{ t('adminUsers.linkedColles.fabEnterCode') }}</span>
                  </button>
                </div>
              </Transition>
            </div>

            <button
              type="button"
              class="c-linked-colles-modal__close-btn"
              data-testid="close-linked-colles-modal-btn"
              :aria-label="t('common.close')"
              @click="handleClose"
            >
              <ion-icon :icon="iconClose" aria-hidden="true" />
            </button>
          </div>

          <div class="c-linked-colles-modal__subbar">
            <AppToggle
              id="colla-links-enabled-toggle"
              :model-value="collaLinksEnabled"
              :label="
                collaLinksEnabled
                  ? t('adminUsers.linkedColles.toggleEnabledLabel')
                  : t('adminUsers.linkedColles.toggleDisabledLabel')
              "
              :disabled="isUpdatingSettings || isLoading"
              data-testid="colla-links-enabled-toggle"
              @update:model-value="handleToggleCollaLinks"
            />
            <div class="c-linked-colles-modal__counter">
              <span class="c-linked-colles-modal__count-value">{{ trustedCollas.length }}</span>
              {{ t('adminUsers.linkedColles.counterSuffix') }}
            </div>
          </div>
        </header>

        <section class="c-linked-colles-modal__list-section" :aria-label="t('adminUsers.linkedColles.modalTitle')">
          <output v-if="isLoading" class="c-linked-colles-modal__loading">
            <ion-spinner name="crescent" />
          </output>

          <p v-else-if="!collaLinksEnabled" class="c-linked-colles-modal__empty" data-testid="colla-links-disabled-msg">
            {{ t('adminUsers.linkedColles.disabledMessage') }}
          </p>

          <p v-else-if="trustedCollas.length === 0" class="c-linked-colles-modal__empty">
            {{ t('adminUsers.linkedColles.empty') }}
          </p>

          <ul v-else class="c-linked-colles-modal__list">
            <li
              v-for="colla in trustedCollas"
              :key="colla.id"
              class="c-linked-colles-modal__item"
              :data-testid="`linked-colla-item-${colla.id}`"
            >
              <CollaListItem :colla="colla">
                <template #trailing>
                  <button
                    type="button"
                    class="c-linked-colles-modal__unlink-btn"
                    :data-testid="`unlink-colla-btn-${colla.id}`"
                    :aria-label="t('adminUsers.linkedColles.unlinkAriaLabel', { name: colla.name })"
                    :disabled="updatingCollaId === colla.id"
                    @click="handleUnlink(colla)"
                  >
                    <ion-icon :icon="iconDelete" aria-hidden="true" />
                  </button>
                </template>
              </CollaListItem>
            </li>
          </ul>
        </section>
      </div>

      <div
        v-if="collaLinksEnabled && isFabMenuOpen"
        class="c-linked-colles-modal__fab-backdrop"
        aria-hidden="true"
        @click="isFabMenuOpen = false"
      />

      <div v-if="collaLinksEnabled" class="c-linked-colles-modal__fab-container">
        <Transition
          enter-active-class="c-linked-colles-modal__fab-menu--animating"
          leave-active-class="c-linked-colles-modal__fab-menu--animating"
          enter-from-class="c-linked-colles-modal__fab-menu--hidden"
          leave-to-class="c-linked-colles-modal__fab-menu--hidden"
        >
          <div
            v-if="isFabMenuOpen"
            class="c-linked-colles-modal__fab-menu"
            role="menu"
            data-testid="linked-colles-fab-menu"
            :aria-label="t('adminUsers.linkedColles.fabMenuAriaLabel')"
          >
            <button
              type="button"
              role="menuitem"
              class="c-linked-colles-modal__fab-option"
              data-testid="open-invitation-modal-btn"
              @click="openInvitationModal"
            >
              <span>{{ t('adminUsers.linkedColles.fabGenerateCode') }}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              class="c-linked-colles-modal__fab-option"
              data-testid="open-connect-colla-btn"
              @click="openConnectModal"
            >
              <span>{{ t('adminUsers.linkedColles.fabEnterCode') }}</span>
            </button>
          </div>
        </Transition>

        <button
          type="button"
          class="c-linked-colles-modal__fab"
          data-testid="linked-colles-fab"
          :aria-expanded="isFabMenuOpen"
          :aria-label="t('adminUsers.linkedColles.fabAriaLabel')"
          @click="isFabMenuOpen = !isFabMenuOpen"
        >
          <ion-icon :icon="isFabMenuOpen ? iconClose : iconAdd" aria-hidden="true" />
        </button>
      </div>
    </ion-content>

    <ConnectCollaLinkModal v-model:is-open="isConnectModalOpen" />
    <LinkInvitationModal v-model:is-open="isInvitationModalOpen" />

    <SafeAreaStrip position="bottom" variant="primary" />
  </ion-modal>
</template>

<style lang="scss" src="./LinkedCollesModal.scss"></style>

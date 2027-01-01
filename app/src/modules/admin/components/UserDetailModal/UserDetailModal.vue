<script setup lang="ts">
import ProfileDetails from '@/modules/profile/components/ProfileDetails/ProfileDetails.vue';
import ProfileRoles from '@/modules/profile/components/ProfileRoles/ProfileRoles.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { formatUserHandle } from '@/core/utils/user';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import type { User } from '@/modules/auth/types/auth';
import { AppButton, iconClose, t } from '@shared';
import { computed, ref } from 'vue';

interface Props {
  isOpen: boolean;
  user: User | null;
  isSavingAvatar?: boolean;
}


const props = withDefaults(defineProps<Props>(), {
  isSavingAvatar: false,
});

useModalSystemBars(() => props.isOpen, 'user-detail-modal', SYSTEM_BAR_THEMES.darkBars);

const emit = defineEmits<{
  close: [];
  'edit-details': [];
  'edit-roles': [];
  'select-avatar': [file: File];
  remove: [user: User];
}>();

const avatarComponentRef = ref<InstanceType<typeof UserAvatar> | null>(null);

defineExpose({
  openAvatarPicker: (): void => {
    avatarComponentRef.value?.openFilePicker();
  },
});

const userHandle = computed(() => formatUserHandle(props.user));
</script>

<template>
  <ion-modal
    :is-open="isOpen && !!user"
    class="c-user-detail-modal"
    aria-labelledby="user-modal-title"
    @did-dismiss="emit('close')"
  >
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-user-detail-modal__content">
      <div v-if="user" class="c-user-detail-modal__inner">
        <!-- Capçalera blava del modal d'usuari -->
        <header class="c-user-detail-modal__header">
          <div class="c-user-detail-modal__header-text">
            <h2 id="user-modal-title" class="c-user-detail-modal__title">
              {{ user.is_pending ? t('profile.modals.pendingInvitation') : t('profile.details.title') }}
            </h2>
            <p class="c-user-detail-modal__handle">{{ userHandle }}</p>
          </div>

          <button
            type="button"
            class="c-user-detail-modal__close-btn"
            data-testid="close-modal-btn"
            :aria-label="t('common.close')"
            @click="emit('close')"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>

          <div class="c-user-detail-modal__avatar-wrapper">
            <UserAvatar
              ref="avatarComponentRef"
              :src="user.avatar"
              :alt="user.name"
              size="xl"
              :editable="true"
              :disabled="isSavingAvatar"
              @select-file="emit('select-avatar', $event)"
            />
          </div>
        </header>

        <!-- Components reutilitzats exactament iguals per a registrats i pendents -->
        <ProfileDetails
          :user="user"
          :editable="true"
          class="c-user-detail-modal__details"
          @edit="emit('edit-details')"
        />

        <ProfileRoles
          :user="user"
          :editable="true"
          class="c-user-detail-modal__roles"
          @edit="emit('edit-roles')"
        />

        <section class="c-user-detail-modal__security-section">
          <AppButton
            type="button"
            variant="outline-primary"
            class="c-user-detail-modal__action-btn"
            @click="emit('remove', user)"
          >
            {{ user.is_pending ? t('profile.modals.cancelAuthorization') : t('profile.modals.deleteUser') }}
          </AppButton>
        </section>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="dark" />
  </ion-modal>
</template>

<style lang="scss" src="./UserDetailModal.scss"></style>

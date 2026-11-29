<script setup lang="ts">
import ProfileDetails from '@/components/ProfileDetails/ProfileDetails.vue';
import ProfileRoles from '@/components/ProfileRoles/ProfileRoles.vue';
import SafeAreaStrip from '@/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/components/UserAvatar/UserAvatar.vue';
import { useModalSystemBars } from '@/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import type { User } from '@shared';
import { AppAlert, AppButton, iconClose, iconError } from '@shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  user: User | null;
  isSavingAvatar?: boolean;
  avatarError?: string;
}

const { t } = useI18n();

const props = withDefaults(defineProps<Props>(), {
  isSavingAvatar: false,
  avatarError: '',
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

const userHandle = computed(() => {
  if (props.user?.username) return `#${props.user.username.replace(/^#/, '')}`;
  if (props.user?.email) return `#${props.user.email.split('@')[0]}`;
  if (props.user?.name) return `#${props.user.name.toLowerCase().replace(/\s+/g, '')}`;
  return '#usuari';
});
</script>

<template>
  <ion-modal :is-open="isOpen && !!user" class="c-user-detail-modal" @did-dismiss="emit('close')">
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-user-detail-modal__content">
      <div v-if="user" class="c-user-detail-modal__inner">
        <!-- Cyan Hero Header igual que ProfilePage -->
        <header class="c-profile-header">
          <div class="c-profile-header__top">
            <div class="c-profile-header__text">
              <h1 id="user-modal-title" class="c-profile-header__title">
                {{ user.is_pending ? t('profile.modals.pendingInvitation') : t('profile.details.title') }}
              </h1>
              <p class="c-profile-header__handle">{{ userHandle }}</p>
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
          </div>

          <div class="c-profile-header__avatar-wrapper">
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
        <ProfileDetails :user="user" :editable="true" @edit="emit('edit-details')">
          <template v-if="avatarError" #alerts>
            <AppAlert variant="danger">
              <template #icon>
                <ion-icon :icon="iconError" aria-hidden="true" />
              </template>
              {{ avatarError }}
            </AppAlert>
          </template>
        </ProfileDetails>

        <ProfileRoles :user="user" :editable="true" @edit="emit('edit-roles')" />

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

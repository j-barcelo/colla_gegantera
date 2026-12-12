<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { normalizeCollaUrl, useSavedCollas } from '@/core/services/collas';
import { IonContent, IonIcon, IonPage, IonSpinner } from '@ionic/vue';
import { AppInput, DEFAULT_BRANDING, iconCheck, iconClose, useNotification } from '@shared';
import defaultLogoUrl from '@shared/assets/images/logo-colla.svg';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
const { savedCollas, connectAndSaveColla } = useSavedCollas();
const { notify } = useNotification();

const urlInput = ref('');
const urlError = ref('');
const isSubmitting = ref(false);

const validateUrl = (value: string): string => {
  if (!value.trim()) return t('auth.colla.urlRequired');
  if (!normalizeCollaUrl(value)) return t('auth.colla.urlInvalid');
  return '';
};

const resolveConnectErrorDetail = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  return typeof err === 'string' ? err : '';
};

const handleConnect = async (): Promise<void> => {
  const validationError = validateUrl(urlInput.value);
  urlError.value = validationError;
  if (validationError) return;

  isSubmitting.value = true;
  try {
    await connectAndSaveColla(urlInput.value);
    await router.replace('/login');
  } catch (err: unknown) {
    const detail = resolveConnectErrorDetail(err);
    let message = t('auth.colla.connectFailed');
    if (detail === 'INVALID_URL') {
      message = t('auth.colla.urlInvalid');
    } else if (detail) {
      message = `${t('auth.colla.connectFailed')} (${detail})`;
    }
    urlError.value = message;
    notify({ message, variant: 'danger' });
  } finally {
    isSubmitting.value = false;
  }
};
const handleCancel = async (): Promise<void> => {
  await router.replace('/login');
};
</script>

<template>
  <ion-page class="c-connect-colla-page" :style="{ '--cl-primary': DEFAULT_BRANDING.primary_color }">
    <SafeAreaStrip position="top" variant="primary" />
    <ion-content class="c-connect-colla-content">
      <form class="c-connect-colla" novalidate @submit.prevent="handleConnect">
        <header v-if="savedCollas.length > 0" class="c-connect-colla__topbar">
          <button
            type="button"
            class="c-connect-colla__close"
            data-testid="close-connect-btn"
            :aria-label="t('common.close')"
            :disabled="isSubmitting"
            @click="handleCancel"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <div class="c-connect-colla__main">
          <header class="c-connect-colla__header">
            <figure class="c-connect-colla__brand">
              <img :src="defaultLogoUrl" :alt="t('auth.login.logoAlt')" class="c-connect-colla__logo" width="300" height="125" />
              <figcaption class="u-visually-hidden">{{ t('auth.login.logoAlt') }}</figcaption>
            </figure>
          </header>

          <section class="c-connect-colla__body" aria-labelledby="connect-colla-heading">
            <h1 id="connect-colla-heading" class="c-connect-colla__title">{{ t('auth.colla.connectTitle') }}</h1>
            <p class="c-connect-colla__subtitle">{{ t('auth.colla.connectSubtitle') }}</p>

            <AppInput
              id="colla-url"
              v-model="urlInput"
              v-model:error="urlError"
              type="url"
              name="colla_url"
              inputmode="url"
              autocomplete="url"
              :label="t('auth.colla.urlLabel')"
              :placeholder="t('auth.colla.urlPlaceholder')"
              :disabled="isSubmitting"
              :validator="validateUrl"
            />
          </section>
        </div>

        <ModalActionFooter
          v-if="savedCollas.length > 0"
          :submit-label="isSubmitting ? t('auth.colla.submitting') : t('auth.colla.submit')"
          :is-loading="isSubmitting"
          cancel-test-id="cancel-connect-btn"
          submit-test-id="submit-connect-btn"
          @cancel="handleCancel"
        />

        <footer v-else class="c-connect-colla__footer">
          <button
            type="submit"
            class="c-connect-colla__submit-full"
            data-testid="submit-connect-btn"
            :disabled="isSubmitting"
          >
            <ion-spinner v-if="isSubmitting" name="crescent" />
            <ion-icon v-else :icon="iconCheck" aria-hidden="true" />
            <span>{{ isSubmitting ? t('auth.colla.submitting') : t('auth.colla.submit') }}</span>
          </button>
        </footer>
      </form>
    </ion-content>
    <SafeAreaStrip position="bottom" variant="light" />
  </ion-page>
</template>

<style lang="scss" src="./ConnectCollaPage.scss"></style>

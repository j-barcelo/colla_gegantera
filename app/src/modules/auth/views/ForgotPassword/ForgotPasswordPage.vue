<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { IonContent, IonPage } from '@ionic/vue';
import {
  AppButton,
  AppInput,
  resolveStorageUrl,
  useBranding,
  useForm,
  useNotification,
  VALIDATION_MESSAGES,
  validators,
} from '@shared';
import defaultLogoUrl from '@shared/assets/images/logo-colla.svg';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
const { forgotPassword, resetPassword, isLoading } = useAuth();
const { branding } = useBranding();
const { notify } = useNotification();

const logoSrc = computed(() => resolveStorageUrl(branding.value.logo_url) || defaultLogoUrl);
const brandLabel = computed(() => branding.value.colla_name || t('auth.login.logoAlt'));

const step = ref<'request' | 'reset'>('request');
const email = ref('');
const code = ref('');
const password = ref('');
const passwordConfirmation = ref('');

const requestForm = useForm(['email'] as const);
const resetForm = useForm(['code', 'password', 'password_confirmation'] as const);

const validateEmail = validators.email(VALIDATION_MESSAGES.emailRequired);
const validateCode = (value: string): string =>
  /^\d{6}$/.test(value.trim()) ? '' : t('auth.forgotPassword.codeInvalid');
const validatePassword = validators.password();
const validateConfirmation = validators.passwordConfirmation(() => password.value);

const sendResetCode = async (): Promise<boolean> => {
  try {
    const response = await forgotPassword(email.value.trim());
    notify({ message: response.message, variant: 'success' });
    return true;
  } catch (err: unknown) {
    requestForm.handleServerErrors(err);
    if (requestForm.generalError.value) {
      notify({ message: requestForm.generalError.value, variant: 'danger' });
    }
    return false;
  }
};

const handleRequest = async (): Promise<void> => {
  if (!requestForm.validate()) return;
  if (await sendResetCode()) {
    step.value = 'reset';
  }
};

const handleResend = async (): Promise<void> => {
  await sendResetCode();
};

const handleReset = async (): Promise<void> => {
  if (!resetForm.validate()) return;

  try {
    const response = await resetPassword({
      email: email.value.trim(),
      code: code.value.trim(),
      password: password.value,
      password_confirmation: passwordConfirmation.value,
    });

    notify({ message: response.message, variant: 'success' });
    await router.push('/login');
  } catch (err: unknown) {
    resetForm.handleServerErrors(err);
    if (resetForm.generalError.value) {
      notify({ message: resetForm.generalError.value, variant: 'danger' });
    }
  }
};
</script>

<template>
  <ion-page class="c-login-page">
    <SafeAreaStrip position="top" variant="primary" />
    <ion-content class="c-login-content">
      <main class="c-login c-login--forgot">
        <header class="c-login__header">
          <figure class="c-login__brand">
            <img :src="logoSrc" :alt="brandLabel" class="c-login__logo" width="300" height="125" />
            <figcaption class="u-visually-hidden">{{ brandLabel }}</figcaption>
          </figure>
        </header>

        <section class="c-login__body" aria-labelledby="forgot-heading">
          <h1 id="forgot-heading" class="u-visually-hidden">{{ t('auth.forgotPassword.title') }}</h1>

          <p class="c-login__subtitle">
            {{
              step === 'request'
                ? t('auth.forgotPassword.requestSubtitle')
                : t('auth.forgotPassword.resetSubtitle', { email: email.trim() })
            }}
          </p>

          <form v-if="step === 'request'" class="c-login__form" @submit.prevent="handleRequest">
            <AppInput
              id="forgot-email"
              :ref="requestForm.registerInput('email')"
              v-model="email"
              v-model:error="requestForm.errors.email"
              type="email"
              name="email"
              autocomplete="email"
              :label="t('auth.forgotPassword.emailLabel')"
              :placeholder="t('auth.forgotPassword.emailPlaceholder')"
              :disabled="isLoading"
              :validator="validateEmail"
            />

            <div class="c-login__btn-wrap">
              <AppButton type="submit" variant="outline-light" :disabled="isLoading">
                {{ isLoading ? t('auth.forgotPassword.sendingCode') : t('auth.forgotPassword.sendCode') }}
              </AppButton>
            </div>
          </form>

          <form v-else class="c-login__form" @submit.prevent="handleReset">
            <AppInput
              id="reset-code"
              :ref="resetForm.registerInput('code')"
              v-model="code"
              v-model:error="resetForm.errors.code"
              type="text"
              name="code"
              inputmode="numeric"
              :label="t('auth.forgotPassword.codeLabel')"
              :placeholder="t('auth.forgotPassword.codePlaceholder')"
              :disabled="isLoading"
              :validator="validateCode"
            />

            <AppInput
              id="reset-password"
              :ref="resetForm.registerInput('password')"
              v-model="password"
              v-model:error="resetForm.errors.password"
              type="password"
              name="password"
              autocomplete="new-password"
              :label="t('auth.forgotPassword.passwordLabel')"
              :placeholder="t('auth.forgotPassword.passwordPlaceholder')"
              :disabled="isLoading"
              :validator="validatePassword"
              @update:model-value="resetForm.validateFieldIfTouched('password_confirmation')"
            />

            <AppInput
              id="reset-password-confirmation"
              :ref="resetForm.registerInput('password_confirmation')"
              v-model="passwordConfirmation"
              v-model:error="resetForm.errors.password_confirmation"
              type="password"
              name="password_confirmation"
              autocomplete="new-password"
              :label="t('auth.forgotPassword.confirmPasswordLabel')"
              :placeholder="t('auth.forgotPassword.confirmPasswordPlaceholder')"
              :disabled="isLoading"
              :validator="validateConfirmation"
            />

            <div class="c-login__links-row">
              <button
                type="button"
                class="c-login__link c-login__action-link"
                :disabled="isLoading"
                @click="handleResend"
              >
                {{ t('auth.forgotPassword.resendCode') }}
              </button>
            </div>

            <div class="c-login__btn-wrap">
              <AppButton type="submit" variant="outline-light" :disabled="isLoading">
                {{ isLoading ? t('auth.forgotPassword.resetSubmitting') : t('auth.forgotPassword.resetSubmit') }}
              </AppButton>
            </div>
          </form>

          <div class="c-login__footer-link">
            <router-link to="/login" class="c-login__link"> {{ t('auth.forgotPassword.backToLogin') }} </router-link>
          </div>
        </section>
      </main>
    </ion-content>
    <SafeAreaStrip position="bottom" variant="primary" />
  </ion-page>
</template>

<style lang="scss" src="./ForgotPasswordPage.scss"></style>

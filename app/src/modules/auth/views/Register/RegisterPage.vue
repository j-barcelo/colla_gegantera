<script setup lang="ts">
import CollaSelector from '@/modules/auth/components/CollaSelector/CollaSelector.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { isGenericCollaMode, useSavedCollas } from '@/core/services/collas';
import { IonContent, IonPage } from '@ionic/vue';
import {
  ApiError,
  AppButton,
  AppInput,
  FORM_MESSAGES,
  resolveStorageUrl,
  useBranding,
  useForm,
  useNotification,
  VALIDATION_MESSAGES,
  validators,
} from '@shared';
import defaultLogoUrl from '@shared/assets/images/logo-colla.svg';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
const { register, isLoading } = useAuth();
const { notify } = useNotification();
const { branding } = useBranding();
const { savedCollas } = useSavedCollas();

const showCollaSelector = computed(() => isGenericCollaMode() && savedCollas.value.length > 0);

const logoSrc = computed(() => resolveStorageUrl(branding.value.logo_url) || defaultLogoUrl);
const brandLabel = computed(() => branding.value.colla_name || t('auth.register.logoAlt'));

const name = ref('');
const surname = ref('');
const email = ref('');
const password = ref('');
const passwordConfirmation = ref('');

const { errors, generalError, registerInput, validate, validateFieldIfTouched, handleServerErrors } = useForm(
  ['name', 'surname', 'email', 'password', 'password_confirmation'] as const,
  { fallbackMessage: FORM_MESSAGES.registerFallback },
);

const validateName = validators.required(VALIDATION_MESSAGES.nameRequired);
const validateSurname = validators.required(VALIDATION_MESSAGES.surnameRequired);
const validateEmail = validators.email(VALIDATION_MESSAGES.userRequired);
const validatePassword = validators.password();
const validateConfirmation = validators.passwordConfirmation(() => password.value);

const onPasswordChange = (): void => {
  validateFieldIfTouched('password_confirmation');
};

const isUnauthorizedEmailError = (err: unknown): boolean => {
  if (!(err instanceof ApiError)) return false;
  const emailMsg = err.errors?.email?.[0] ?? '';
  return emailMsg.toLowerCase().includes('autoritzat');
};

const notifyRegisterError = (err: unknown): void => {
  handleServerErrors(err);

  if (isUnauthorizedEmailError(err)) {
    errors.email = t('auth.register.unauthorizedEmail');
    notify({
      title: t('auth.register.unauthorizedTitle'),
      message: t('auth.register.unauthorizedMessage'),
      variant: 'danger',
      duration: 5000,
    });
    return;
  }

  if (generalError.value) {
    notify({ message: generalError.value, variant: 'danger' });
  }
};

const handleRegister = async (): Promise<void> => {
  if (!validate()) return;

  try {
    await register({
      name: name.value.trim(),
      surname: surname.value.trim(),
      email: email.value.trim(),
      password: password.value,
      password_confirmation: passwordConfirmation.value,
      device_name: 'Ionic App',
    });

    await router.push('/tabs/home');
  } catch (err: unknown) {
    notifyRegisterError(err);
  }
};
</script>

<template>
  <ion-page class="c-login-page">
    <SafeAreaStrip position="top" variant="primary" />
    <CollaSelector v-if="showCollaSelector" />
    <ion-content class="c-login-content">
      <main class="c-login c-login--register">
        <header class="c-login__header">
          <figure class="c-login__brand">
            <img :src="logoSrc" :alt="brandLabel" class="c-login__logo" width="300" height="125" />
            <figcaption class="u-visually-hidden">{{ brandLabel }}</figcaption>
          </figure>
        </header>

        <section class="c-login__body" aria-labelledby="register-heading">
          <h1 id="register-heading" class="u-visually-hidden">{{ t('auth.register.title') }}</h1>

          <form class="c-login__form" @submit.prevent="handleRegister">
            <AppInput
              id="register-name"
              :ref="registerInput('name')"
              v-model="name"
              v-model:error="errors.name"
              type="text"
              name="name"
              :label="t('auth.register.nameLabel')"
              :placeholder="t('auth.register.namePlaceholder')"
              :disabled="isLoading"
              :validator="validateName"
            />

            <AppInput
              id="register-surname"
              :ref="registerInput('surname')"
              v-model="surname"
              v-model:error="errors.surname"
              type="text"
              name="surname"
              :label="t('auth.register.surnameLabel')"
              :placeholder="t('auth.register.surnamePlaceholder')"
              :disabled="isLoading"
              :validator="validateSurname"
            />

            <AppInput
              id="register-email"
              :ref="registerInput('email')"
              v-model="email"
              v-model:error="errors.email"
              type="email"
              name="email"
              autocomplete="email"
              :label="t('auth.register.emailLabel')"
              :placeholder="t('auth.register.emailPlaceholder')"
              :disabled="isLoading"
              :validator="validateEmail"
            />

            <AppInput
              id="register-password"
              :ref="registerInput('password')"
              v-model="password"
              v-model:error="errors.password"
              type="password"
              name="password"
              autocomplete="new-password"
              :label="t('auth.register.passwordLabel')"
              :placeholder="t('auth.register.passwordPlaceholder')"
              :disabled="isLoading"
              :validator="validatePassword"
              @update:model-value="onPasswordChange"
            />

            <AppInput
              id="register-password-confirmation"
              :ref="registerInput('password_confirmation')"
              v-model="passwordConfirmation"
              v-model:error="errors.password_confirmation"
              type="password"
              name="password_confirmation"
              autocomplete="new-password"
              :label="t('auth.register.confirmPasswordLabel')"
              :placeholder="t('auth.register.confirmPasswordPlaceholder')"
              :disabled="isLoading"
              :validator="validateConfirmation"
            />

            <div class="c-login__links-row">
              <router-link to="/login" class="c-login__link"> {{ t('auth.register.hasAccount') }} </router-link>
            </div>

            <div class="c-login__btn-wrap">
              <AppButton type="submit" variant="outline-light" :disabled="isLoading">
                {{ isLoading ? t('auth.register.submitting') : t('auth.register.submit') }}
              </AppButton>
            </div>
          </form>
        </section>
      </main>
    </ion-content>
    <SafeAreaStrip position="bottom" variant="primary" />
  </ion-page>
</template>

<style lang="scss" src="./RegisterPage.scss"></style>

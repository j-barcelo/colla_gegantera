<script setup lang="ts">
import { IonContent, IonIcon, IonPage } from '@ionic/vue';
import {
  AppAlert,
  AppButton,
  AppInput,
  FORM_MESSAGES,
  iconError,
  useForm,
  VALIDATION_MESSAGES,
  validators,
} from '@shared';
import { useAuth } from '@shared/composables/useAuth';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
const { login, isLoading } = useAuth();

const email = ref('');
const password = ref('');

const { errors, generalError, registerInput, validate, handleServerErrors } = useForm(['email', 'password'] as const, {
  fallbackMessage: FORM_MESSAGES.invalidCredentials,
  credentialsMessage: FORM_MESSAGES.invalidCredentials,
});

const validateEmail = validators.required(VALIDATION_MESSAGES.userRequired);
const validatePassword = validators.required(VALIDATION_MESSAGES.passwordRequired);

const handleLogin = async (): Promise<void> => {
  if (!validate()) return;

  try {
    await login({
      email: email.value.trim(),
      password: password.value,
      device_name: 'Ionic App',
    });

    await router.push('/tabs/home');
  } catch (err: unknown) {
    handleServerErrors(err);
  }
};
</script>

<template>
  <ion-page>
    <ion-content :fullscreen="true" class="c-login-content">
      <main class="c-login">
        <header class="c-login__header">
          <figure class="c-login__brand">
            <img
              src="@shared/assets/images/logo-colla.svg"
              :alt="t('auth.login.logoAlt')"
              class="c-login__logo"
              width="300"
              height="125"
            />
            <figcaption class="u-visually-hidden">{{ t('auth.login.logoCaption') }}</figcaption>
          </figure>
        </header>

        <section class="c-login__body" aria-labelledby="login-heading">
          <h1 id="login-heading" class="u-visually-hidden">{{ t('auth.login.title') }}</h1>

          <!-- Global alert if unexpected connection error -->
          <AppAlert v-if="generalError" variant="danger">
            <template #icon>
              <ion-icon :icon="iconError" aria-hidden="true" />
            </template>
            {{ generalError }}
          </AppAlert>

          <form class="c-login__form" @submit.prevent="handleLogin">
            <AppInput
              id="login-email"
              :ref="registerInput('email')"
              v-model="email"
              v-model:error="errors.email"
              type="email"
              name="email"
              autocomplete="email"
              :label="t('auth.login.emailLabel')"
              :placeholder="t('auth.login.emailPlaceholder')"
              :disabled="isLoading"
              :validator="validateEmail"
            />

            <AppInput
              id="login-password"
              :ref="registerInput('password')"
              v-model="password"
              v-model:error="errors.password"
              type="password"
              name="password"
              autocomplete="current-password"
              :label="t('auth.login.passwordLabel')"
              :placeholder="t('auth.login.passwordPlaceholder')"
              :disabled="isLoading"
              :validator="validatePassword"
            />

            <div class="c-login__links-row">
              <a href="#recuperar" class="c-login__link" @click.prevent> {{ t('auth.login.forgotPassword') }} </a>
            </div>

            <div class="c-login__btn-wrap">
              <AppButton type="submit" variant="outline-light" :disabled="isLoading">
                {{ isLoading ? t('auth.login.submitting') : t('auth.login.submit') }}
              </AppButton>
            </div>

            <div class="c-login__footer-link">
              <router-link to="/register" class="c-login__link"> {{ t('auth.login.noAccount') }} </router-link>
            </div>
          </form>
        </section>
      </main>
    </ion-content>
  </ion-page>
</template>

<style lang="scss" src="./LoginPage.scss"></style>

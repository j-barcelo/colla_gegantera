<script setup lang="ts">
import { useSavedCollas, type SavedColla } from '@/core/services/collas';
import { alertController } from '@ionic/vue';
import { useOverlayClose } from '@shared/core/composables/useOverlayClose';
import { pathAdd, pathChevronRight, pathDelete } from '@shared/core/icons';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
const { savedCollas, activeCollaUrl, activeColla, selectColla, removeColla, refreshSavedCollas } = useSavedCollas();

const rootRef = ref<HTMLElement | null>(null);
const isOpen = ref(false);

const activeLabel = computed(() => activeColla.value?.name || activeCollaUrl.value);

const toggleMenu = (): void => {
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    void refreshSavedCollas();
  }
};

const closeMenu = (): void => {
  isOpen.value = false;
};

const handleSelect = (url: string): void => {
  selectColla(url);
  closeMenu();
};

const handleRemove = async (colla: SavedColla): Promise<void> => {
  closeMenu();

  const alert = await alertController.create({
    header: t('auth.colla.removeConfirmHeader'),
    message: t('auth.colla.removeConfirmMessage', { name: colla.name }),
    buttons: [
      { text: t('common.cancel'), role: 'cancel' },
      {
        text: t('common.delete'),
        role: 'destructive',
        handler: async () => {
          const hasRemaining = removeColla(colla.url);
          if (!hasRemaining) {
            await router.replace('/connect');
          }
        },
      },
    ],
  });

  await alert.present();
};

const handleAddNew = async (): Promise<void> => {
  closeMenu();
  await router.push('/connect');
};

useOverlayClose(rootRef, isOpen, closeMenu);
</script>

<template>
  <div ref="rootRef" class="c-colla-selector">
    <button
      type="button"
      class="c-colla-selector__trigger"
      :aria-expanded="isOpen"
      :aria-label="t('auth.colla.selectorAriaLabel')"
      @click="toggleMenu"
    >
      <span class="c-colla-selector__label">{{ activeLabel }}</span>
      <svg
        class="c-colla-selector__chevron"
        :class="{ 'c-colla-selector__chevron--open': isOpen }"
        viewBox="0 -960 960 960"
        fill="currentColor"
        aria-hidden="true"
      >
        <path :d="pathChevronRight" />
      </svg>
    </button>

    <ul v-if="isOpen" class="c-colla-selector__menu" :aria-label="t('auth.colla.selectorAriaLabel')">
      <li
        v-for="colla in savedCollas"
        :key="colla.url"
        class="c-colla-selector__item"
        :class="{ 'c-colla-selector__item--active': colla.url === activeCollaUrl }"
      >
        <button
          type="button"
          class="c-colla-selector__option"
          :aria-current="colla.url === activeCollaUrl ? 'true' : undefined"
          @click="handleSelect(colla.url)"
        >
          <span class="c-colla-selector__option-name">{{ colla.name }}</span>
        </button>

        <button
          type="button"
          class="c-colla-selector__remove"
          :aria-label="t('auth.colla.removeAriaLabel', { name: colla.name })"
          @click.stop="handleRemove(colla)"
        >
          <svg class="c-colla-selector__remove-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="pathDelete" />
          </svg>
        </button>
      </li>

      <li aria-hidden="true">
        <hr class="c-colla-selector__divider" />
      </li>

      <li class="c-colla-selector__item">
        <button type="button" class="c-colla-selector__add" @click="handleAddNew">
          <svg class="c-colla-selector__add-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="pathAdd" />
          </svg>
          <span>{{ t('auth.colla.addNew') }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" src="./CollaSelector.scss"></style>

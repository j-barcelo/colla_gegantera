import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { useMediaQuery } from '../../core/composables/useMediaQuery';
import { useOverlayClose } from '../../core/composables/useOverlayClose';
import type { FormOption } from '../../core/types/common';

const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

export interface UseCustomSelectOptions<T extends FormOption = FormOption> {
  modelValue: () => string;
  options: () => T[];
  disabled: () => boolean;
  onSelect: (value: string) => void;
}

export interface UseCustomSelectReturn<T extends FormOption = FormOption> {
  rootRef: Ref<HTMLElement | null>;
  isOpen: Ref<boolean>;
  useCustomMenu: Ref<boolean>;
  activeOption: ComputedRef<T | null>;
  toggleMenu: () => void;
  closeMenu: () => void;
  selectOption: (value: string) => void;
  onNativeChange: (event: Event) => void;
}

export function useCustomSelect<T extends FormOption = FormOption>(
  config: UseCustomSelectOptions<T>,
): UseCustomSelectReturn<T> {
  const rootRef = ref<HTMLElement | null>(null);
  const isOpen = ref(false);
  const useCustomMenu = useMediaQuery(FINE_POINTER_QUERY);

  const activeOption = computed(() => config.options().find((option) => option.value === config.modelValue()) ?? null);

  watch(useCustomMenu, (value) => {
    if (!value) isOpen.value = false;
  });

  const toggleMenu = (): void => {
    if (config.disabled()) return;
    isOpen.value = !isOpen.value;
  };

  const closeMenu = (): void => {
    isOpen.value = false;
  };

  const selectOption = (value: string): void => {
    config.onSelect(value);
    closeMenu();
  };

  const onNativeChange = (event: Event): void => {
    const target = event.target as HTMLSelectElement;
    config.onSelect(target.value);
  };

  useOverlayClose(rootRef, isOpen, closeMenu);

  return {
    rootRef,
    isOpen,
    useCustomMenu,
    activeOption,
    toggleMenu,
    closeMenu,
    selectOption,
    onNativeChange,
  };
}

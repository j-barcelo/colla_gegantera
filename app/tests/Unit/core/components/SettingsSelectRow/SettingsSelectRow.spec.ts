import SettingsSelectRow from '@/core/components/SettingsSelectRow/SettingsSelectRow.vue';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

const options = [
  { value: 'default', label: 'Per defecte', note: 'Català' },
  { value: 'ca', label: 'Català' },
  { value: 'es', label: 'Español' },
];

describe('SettingsSelectRow.vue', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders native overlay select on mobile and emits update:modelValue on change', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
      configurable: true,
    });

    const wrapper = mount(SettingsSelectRow, {
      props: {
        id: 'locale-row',
        label: 'Idioma',
        modelValue: 'default',
        variant: 'responsive-light',
        options,
      },
    });

    const select = wrapper.find('select.c-settings-select-row__native');
    expect(select.exists()).toBe(true);
    expect(wrapper.text()).toContain('Idioma');
    expect(wrapper.text()).toContain('Per defecte');

    await select.setValue('es');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['es']);
  });

  it('opens compact right-aligned dropdown on desktop and selects an option', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
      configurable: true,
    });

    const wrapper = mount(SettingsSelectRow, {
      props: {
        id: 'locale-row',
        label: 'Idioma predeterminat',
        modelValue: 'ca',
        variant: 'light',
        options,
      },
    });
    await wrapper.vm.$nextTick();

    await wrapper.find('.c-settings-select-row__trigger').trigger('click');
    const menuOptions = wrapper.findAll('.c-settings-select-row__option');
    expect(menuOptions).toHaveLength(3);

    await menuOptions[2].trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['es']);
    expect(wrapper.find('.c-settings-select-row__menu').exists()).toBe(false);
  });
});

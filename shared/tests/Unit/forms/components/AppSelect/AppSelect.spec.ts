import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AppSelect from '../../../../../src/forms/components/AppSelect/AppSelect.vue';

const options = [
  { value: 'mysql', label: 'MySQL', note: 'Recomanat' },
  { value: 'pgsql', label: 'PostgreSQL' },
  { value: 'sqlite', label: 'SQLite' },
];

describe('AppSelect.vue', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders native select on non-desktop and emits update:modelValue on change', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
      configurable: true,
    });

    const wrapper = mount(AppSelect, {
      props: {
        id: 'db-conn',
        label: 'Connexió',
        showLabel: true,
        modelValue: 'mysql',
        options,
      },
    });

    const select = wrapper.find('select');
    expect(select.exists()).toBe(true);
    expect(wrapper.find('label').classes()).toContain('c-input__label');
    expect(wrapper.findAll('option')[0].text()).toBe('MySQL (Recomanat)');

    await select.setValue('pgsql');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['pgsql']);
  });

  it('renders custom dropdown on desktop, toggles menu, selects option, and respects disabled', async () => {
    let changeHandler: (() => void) | null = null;
    const mediaQuery = {
      matches: true,
      addEventListener: vi.fn((_event: string, cb: () => void) => {
        changeHandler = cb;
      }),
      removeEventListener: vi.fn(),
    };

    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue(mediaQuery),
      configurable: true,
    });

    const wrapper = mount(AppSelect, {
      props: {
        id: 'db-conn',
        name: 'db_connection',
        label: 'Connexió',
        modelValue: 'mysql',
        options,
      },
    });
    await wrapper.vm.$nextTick();

    const trigger = wrapper.find('.c-select__trigger');
    expect(trigger.exists()).toBe(true);
    expect(trigger.text()).toContain('MySQL');
    expect(trigger.text()).toContain('(Recomanat)');

    await trigger.trigger('click');
    const menuItems = wrapper.findAll('.c-select__option');
    expect(menuItems).toHaveLength(3);

    await menuItems[1].trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['pgsql']);
    expect(wrapper.find('.c-select__menu').exists()).toBe(false);

    // Media query switches to mobile -> closes menu and renders native select
    await trigger.trigger('click');
    mediaQuery.matches = false;
    changeHandler?.();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('select').exists()).toBe(true);

    wrapper.unmount();
    expect(mediaQuery.removeEventListener).toHaveBeenCalled();
  });

  it('does not open desktop menu when disabled', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
      configurable: true,
    });

    const wrapper = mount(AppSelect, {
      props: {
        id: 'db-disabled',
        modelValue: 'mysql',
        disabled: true,
        options,
      },
    });
    await wrapper.vm.$nextTick();

    await wrapper.find('.c-select__trigger').trigger('click');
    expect(wrapper.find('.c-select__menu').exists()).toBe(false);
  });
});

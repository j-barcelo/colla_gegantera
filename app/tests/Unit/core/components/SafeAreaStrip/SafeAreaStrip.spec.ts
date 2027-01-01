import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';

describe('SafeAreaStrip.vue', () => {
  it('renders top strip with default light variant', () => {
    const wrapper = mount(SafeAreaStrip, { props: { position: 'top' } });

    expect(wrapper.attributes('aria-hidden')).toBe('true');
    expect(wrapper.classes()).toContain('c-safe-area-strip');
    expect(wrapper.classes()).toContain('c-safe-area-strip--top');
    expect(wrapper.classes()).toContain('c-safe-area-strip--light');
  });

  it('renders bottom strip with custom variant', () => {
    const wrapper = mount(SafeAreaStrip, { props: { position: 'bottom', variant: 'dark' } });

    expect(wrapper.classes()).toContain('c-safe-area-strip--bottom');
    expect(wrapper.classes()).toContain('c-safe-area-strip--dark');
  });
});

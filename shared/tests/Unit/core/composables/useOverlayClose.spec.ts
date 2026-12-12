import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { useOverlayClose, type UseOverlayCloseOptions } from '../../../../src/core/composables/useOverlayClose';

function mountHarness(initialOpen = true, options?: UseOverlayCloseOptions) {
  const onClose = vi.fn();

  const TestComponent = defineComponent({
    setup() {
      const rootRef = ref<HTMLElement | null>(null);
      const isOpen = ref(initialOpen);
      useOverlayClose(rootRef, isOpen, onClose, options);
      return { rootRef, isOpen };
    },
    template: `
      <div ref="rootRef" data-testid="inside">
        <button type="button" data-testid="inner-btn">Inner</button>
      </div>
    `,
  });

  const wrapper = mount(TestComponent, { attachTo: document.body });
  return { wrapper, onClose };
}

describe('useOverlayClose', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls onClose when clicking outside while open', () => {
    const { wrapper, onClose } = mountHarness(true);
    const outside = document.createElement('div');
    document.body.appendChild(outside);

    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(1);

    outside.remove();
    wrapper.unmount();
  });

  it('does not call onClose when clicking inside', () => {
    const { wrapper, onClose } = mountHarness(true);

    wrapper.find('[data-testid="inner-btn"]').element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();

    wrapper.unmount();
  });

  it('calls onClose when pressing Escape while open', () => {
    const { wrapper, onClose } = mountHarness(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    wrapper.unmount();
  });

  it('does not call onClose when closed', () => {
    const { wrapper, onClose } = mountHarness(false);

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();

    wrapper.unmount();
  });

  it('registers and removes document listeners with default capture=false', () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');

    const { wrapper } = mountHarness(true);

    const clickCall = addSpy.mock.calls.find(([type]) => type === 'click');
    const keydownCall = addSpy.mock.calls.find(([type]) => type === 'keydown');
    expect(clickCall?.[2]).toEqual({ capture: false });
    expect(keydownCall).toBeDefined();

    wrapper.unmount();

    expect(removeSpy).toHaveBeenCalledWith('click', clickCall?.[1], { capture: false });
    expect(removeSpy).toHaveBeenCalledWith('keydown', keydownCall?.[1]);
  });

  it('registers and removes click listener with capture=true when requested', () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');

    const { wrapper, onClose } = mountHarness(true, { capture: true });

    const clickCall = addSpy.mock.calls.find(([type]) => type === 'click');
    expect(clickCall?.[2]).toEqual({ capture: true });

    const outside = document.createElement('div');
    outside.addEventListener('click', (event) => event.stopPropagation());
    document.body.appendChild(outside);

    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(1);

    wrapper.unmount();

    expect(removeSpy).toHaveBeenCalledWith('click', clickCall?.[1], { capture: true });

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    outside.remove();
  });
});

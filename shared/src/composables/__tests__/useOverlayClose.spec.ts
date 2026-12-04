import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { useOverlayClose } from '../useOverlayClose';

function mountHarness(initialOpen = true, capture = false) {
  const onClose = vi.fn();

  const TestComponent = defineComponent({
    setup() {
      const rootRef = ref<HTMLElement | null>(null);
      const isOpen = ref(initialOpen);
      useOverlayClose(rootRef, isOpen, onClose, { capture });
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

  it('removes listeners on unmount', () => {
    const { wrapper, onClose } = mountHarness(true, true);
    wrapper.unmount();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();
  });
});

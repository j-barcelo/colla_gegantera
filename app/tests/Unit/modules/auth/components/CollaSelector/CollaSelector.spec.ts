import { hydrateSavedCollas, resetSavedCollasState, useSavedCollas } from '@/core/services/collas';
import { alertController } from '@ionic/vue';
import { setStoredApiBaseUrl } from '@shared/core/utils/api';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CollaSelector from '@/modules/auth/components/CollaSelector/CollaSelector.vue';

const pushMock = vi.fn();
const replaceMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
}));

describe('CollaSelector.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    setStoredApiBaseUrl('https://colla-a.cat');
    hydrateSavedCollas(
      JSON.stringify([
        { url: 'https://colla-a.cat', name: 'Colla A' },
        { url: 'https://colla-b.cat', name: 'Colla B' },
      ]),
    );
    resetSavedCollasState();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
  });

  it('switches active colla when selecting another option', async () => {
    const wrapper = mount(CollaSelector);

    expect(wrapper.find('.c-colla-selector__label').text()).toBe('Colla A');

    await wrapper.find('.c-colla-selector__trigger').trigger('click');
    const options = wrapper.findAll('.c-colla-selector__option');
    expect(options).toHaveLength(2);

    await options[1].trigger('click');
    await flushPromises();

    expect(useSavedCollas().activeCollaUrl.value).toBe('https://colla-b.cat');
  });

  it('navigates to /connect when clicking add new colla', async () => {
    const wrapper = mount(CollaSelector);

    await wrapper.find('.c-colla-selector__trigger').trigger('click');
    await wrapper.find('.c-colla-selector__add').trigger('click');

    expect(pushMock).toHaveBeenCalledWith('/connect');
  });

  it('confirms before deleting a colla and redirects to /connect when the last one is removed', async () => {
    vi.spyOn(alertController, 'create').mockImplementation(async (options) => {
      const destructiveBtn = options.buttons?.find(
        (btn): btn is { text: string; role?: string; handler?: () => void | Promise<void> } =>
          typeof btn === 'object' && btn.role === 'destructive',
      );
      return {
        present: async () => {
          await destructiveBtn?.handler?.();
        },
      } as unknown as HTMLIonAlertElement;
    });

    const wrapper = mount(CollaSelector);

    await wrapper.find('.c-colla-selector__trigger').trigger('click');
    await wrapper.findAll('.c-colla-selector__remove')[0].trigger('click');
    await flushPromises();

    expect(useSavedCollas().savedCollas.value).toHaveLength(1);
    expect(replaceMock).not.toHaveBeenCalled();

    await wrapper.find('.c-colla-selector__trigger').trigger('click');
    await wrapper.find('.c-colla-selector__remove').trigger('click');
    await flushPromises();

    expect(useSavedCollas().savedCollas.value).toHaveLength(0);
    expect(replaceMock).toHaveBeenCalledWith('/connect');
  });
});

import LinkedCollesModal from '@/modules/admin/components/LinkedCollesModal/LinkedCollesModal.vue';
import type { TrustedColla } from '@shared';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

const mockFetchTrustedCollas = vi.fn();
const mockRefreshTrustedCollas = vi.fn();
const mockUpdateCollaLinksEnabled = vi.fn();
const mockGenerateInvitation = vi.fn();
const mockPreviewTrustedColla = vi.fn();
const mockConnectTrustedColla = vi.fn();
const mockUnlinkTrustedColla = vi.fn();
const mockNotify = vi.fn();
const mockCanShare = vi.fn().mockResolvedValue({ value: false });
const mockShare = vi.fn().mockResolvedValue({});
const mockTrustedCollas = ref<TrustedColla[]>([]);
const mockCollaLinksEnabled = ref(true);

vi.mock('@capacitor/share', () => ({
  Share: {
    canShare: () => mockCanShare(),
    share: (options: unknown) => mockShare(options),
  },
}));

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    useNotification: () => ({ notify: mockNotify }),
    useTrustedCollas: () => ({
      trustedCollas: mockTrustedCollas,
      collaLinksEnabled: mockCollaLinksEnabled,
      isLoading: ref(false),
      fetchTrustedCollas: mockFetchTrustedCollas,
      refreshTrustedCollas: mockRefreshTrustedCollas,
      updateCollaLinksEnabled: mockUpdateCollaLinksEnabled,
      generateInvitation: mockGenerateInvitation,
      previewTrustedColla: mockPreviewTrustedColla,
      connectTrustedColla: mockConnectTrustedColla,
      unlinkTrustedColla: mockUnlinkTrustedColla,
    }),
  };
});

const mountModal = () =>
  mount(LinkedCollesModal, {
    props: { isOpen: true },
    global: {
      stubs: {
        SafeAreaStrip: true,
        'ion-modal': {
          props: ['isOpen'],
          template: '<div v-if="isOpen"><slot /></div>',
        },
        'ion-content': { template: '<div><slot /></div>' },
        'ion-icon': true,
        'ion-spinner': true,
      },
    },
  });

describe('LinkedCollesModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCollaLinksEnabled.value = true;
    mockTrustedCollas.value = [
      {
        id: 1,
        name: 'Colla Amiga',
        api_url: 'https://colla-amiga.cat',
        logo_url: null,
        can_send: true,
        can_receive: true,
        last_synced_at: null,
        created_at: null,
        updated_at: null,
      },
    ];
    mockFetchTrustedCollas.mockResolvedValue(mockTrustedCollas.value);
    mockRefreshTrustedCollas.mockResolvedValue(mockTrustedCollas.value);
  });

  it('fetches linked collas on open and opens invitation modal with generated code', async () => {
    mockGenerateInvitation.mockResolvedValueOnce({
      code: 'K7M4PX',
      formatted_code: 'K7M-4PX',
      expires_at: '2026-12-24T18:00:00Z',
      api_url: 'https://colla-local.cat',
    });

    const wrapper = mountModal();
    await flushPromises();

    expect(mockFetchTrustedCollas).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-testid="linked-colla-item-1"]').text()).toContain('Colla Amiga');

    await wrapper.find('[data-testid="linked-colles-fab"]').trigger('click');
    await wrapper.find('[data-testid="open-invitation-modal-btn"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="invitation-code-value"]').text()).toBe('K7M-4PX');

    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: writeTextSpy }, configurable: true });
    mockCanShare.mockResolvedValueOnce({ value: false });

    await wrapper.find('[data-testid="share-invitation-code-btn"]').trigger('click');
    await flushPromises();

    expect(writeTextSpy).toHaveBeenCalledWith(expect.stringContaining('K7M-4PX'));
    expect(mockNotify).toHaveBeenCalledWith(expect.objectContaining({ variant: 'primary' }));
  });

  it('opens connect modal from FAB menu, previews remote colla, and links with code', async () => {
    mockPreviewTrustedColla.mockResolvedValueOnce({
      name: 'Gegants de Nord',
      api_url: 'https://gegants-nord.cat',
      logo_url: null,
      primary_color: '#112233',
    });
    mockConnectTrustedColla.mockResolvedValueOnce({
      id: 2,
      name: 'Gegants de Nord',
      api_url: 'https://gegants-nord.cat',
      logo_url: null,
      can_send: true,
      can_receive: true,
      is_active: true,
      last_synced_at: null,
      created_at: null,
      updated_at: null,
    });

    const wrapper = mountModal();
    await flushPromises();

    await wrapper.find('[data-testid="linked-colles-fab"]').trigger('click');
    await wrapper.find('[data-testid="open-connect-colla-btn"]').trigger('click');
    await flushPromises();

    await wrapper.find('#linked-colla-url').setValue('gegants-nord.cat');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mockPreviewTrustedColla).toHaveBeenCalledWith('gegants-nord.cat');
    expect(wrapper.find('[data-testid="colla-preview-card"]').text()).toContain('Gegants de Nord');

    await wrapper.find('#linked-colla-code').setValue('K7M-4PX');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mockConnectTrustedColla).toHaveBeenCalledWith('https://gegants-nord.cat', 'K7M-4PX');
  });

  it('toggles global colla links setting via AppToggle and hides FAB when disabled', async () => {
    mockUpdateCollaLinksEnabled.mockImplementationOnce(async (enabled: boolean) => {
      mockCollaLinksEnabled.value = enabled;
      return enabled;
    });

    const wrapper = mountModal();
    await flushPromises();

    expect(wrapper.find('[data-testid="linked-colles-fab"]').exists()).toBe(true);

    await wrapper.find('#colla-links-enabled-toggle').setValue(false);
    await flushPromises();

    expect(mockUpdateCollaLinksEnabled).toHaveBeenCalledWith(false);
    expect(wrapper.find('[data-testid="linked-colles-fab"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="colla-links-disabled-msg"]').exists()).toBe(true);
  });
});

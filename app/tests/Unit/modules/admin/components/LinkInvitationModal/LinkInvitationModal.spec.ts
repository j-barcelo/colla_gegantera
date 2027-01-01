import { t } from '@shared/modules/i18n/instance';
import LinkInvitationModal from '@/modules/admin/components/LinkInvitationModal/LinkInvitationModal.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGenerateInvitation = vi.fn();
const mockNotify = vi.fn();
const mockCanShare = vi.fn();
const mockShare = vi.fn();

vi.mock('@capacitor/share', () => ({
  Share: {
    canShare: () => mockCanShare(),
    share: (options: unknown) => mockShare(options),
  },
}));

vi.mock('@shared', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared')>();
  return {
    ...actual,
    useTrustedCollas: () => ({ generateInvitation: mockGenerateInvitation }),
    useNotification: () => ({ notify: mockNotify }),
  };
});

const modalStubs = {
  IonModal: { template: '<div><slot /></div>' },
  IonContent: { template: '<div><slot /></div>' },
  IonIcon: true,
  IonSpinner: true,
  SafeAreaStrip: true,
};

describe('LinkInvitationModal.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateInvitation.mockResolvedValue({
      formatted_code: 'K7M-4PX',
      api_url: 'https://colla-a.cat',
      expires_at: '2026-12-27T04:00:00Z',
    });
    mockCanShare.mockResolvedValue({ value: true });
    mockShare.mockResolvedValue({});
  });

  it('switches between code and QR tabs and renders QR image', async () => {
    const wrapper = mount(LinkInvitationModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    expect(wrapper.find('[data-testid="invitation-code-value"]').text()).toBe('K7M-4PX');
    expect(wrapper.find('[data-testid="invitation-panel-code"]').classes()).not.toContain(
      'c-link-invitation-modal__panel--inactive',
    );
    expect(wrapper.find('[data-testid="invitation-panel-qr"]').classes()).toContain(
      'c-link-invitation-modal__panel--inactive',
    );

    await wrapper.find('[data-testid="invitation-tab-qr"]').trigger('click');
    const qrImg = wrapper.find('[data-testid="invitation-qr-image"]');
    expect(qrImg.exists()).toBe(true);
    expect(qrImg.attributes('src')).toContain('data:image/svg+xml');
    expect(wrapper.find('[data-testid="invitation-panel-qr"]').classes()).not.toContain(
      'c-link-invitation-modal__panel--inactive',
    );
    expect(wrapper.find('[data-testid="invitation-panel-code"]').classes()).toContain(
      'c-link-invitation-modal__panel--inactive',
    );

    await wrapper.find('[data-testid="invitation-tab-code"]').trigger('click');
    expect(wrapper.find('[data-testid="invitation-code-value"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="invitation-panel-code"]').classes()).not.toContain(
      'c-link-invitation-modal__panel--inactive',
    );
  });

  it('uses native Share API when available and skips clipboard on cancellation', async () => {
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: writeTextSpy }, configurable: true });

    const wrapper = mount(LinkInvitationModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    await wrapper.find('[data-testid="share-invitation-code-btn"]').trigger('click');
    await flushPromises();
    expect(mockShare).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining('K7M-4PX') }));
    expect(writeTextSpy).not.toHaveBeenCalled();

    // User cancels share dialog -> should not fall back to clipboard
    const abortErr = new Error('User cancelled');
    abortErr.name = 'AbortError';
    mockShare.mockRejectedValueOnce(abortErr);

    await wrapper.find('[data-testid="share-invitation-code-btn"]').trigger('click');
    await flushPromises();
    expect(writeTextSpy).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it('notifies error when both native share and clipboard fail', async () => {
    mockCanShare.mockResolvedValue({ value: false });
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });

    const wrapper = mount(LinkInvitationModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    await wrapper.find('[data-testid="share-invitation-code-btn"]').trigger('click');
    await flushPromises();

    expect(mockNotify).toHaveBeenCalledWith({
      variant: 'danger',
      message: t('adminUsers.linkedColles.genericError'),
    });
  });

  it('hides tabs and shows error state when invitation generation fails', async () => {
    mockGenerateInvitation.mockRejectedValueOnce(new Error('Server error'));

    const wrapper = mount(LinkInvitationModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    expect(wrapper.find('[data-testid="invitation-tab-code"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Server error');
    expect(mockNotify).toHaveBeenCalledWith({ variant: 'danger', message: 'Server error' });
  });
});

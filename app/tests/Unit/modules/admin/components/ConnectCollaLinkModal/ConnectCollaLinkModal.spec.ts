import { t } from '@shared/modules/i18n/instance';
import { buildCollaLinkQrPayload } from '@/core/utils/collaLinkQr';
import ConnectCollaLinkModal from '@/modules/admin/components/ConnectCollaLinkModal/ConnectCollaLinkModal.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockPreviewTrustedColla = vi.fn();
const mockConnectTrustedColla = vi.fn();
const mockNotify = vi.fn();

vi.mock('@shared', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared')>();
  return {
    ...actual,
    useTrustedCollas: () => ({
      previewTrustedColla: mockPreviewTrustedColla,
      connectTrustedColla: mockConnectTrustedColla,
    }),
    useNotification: () => ({
      notify: mockNotify,
    }),
  };
});

describe('ConnectCollaLinkModal.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPreviewTrustedColla.mockResolvedValue({
      name: 'Colla Amiga',
      api_url: 'https://colla-amiga.cat',
      logo_url: null,
      primary_color: '#123456',
    });
  });

  it('fills URL and code and previews colla when a valid QR is scanned', async () => {
    const wrapper = mount(ConnectCollaLinkModal, {
      props: { isOpen: true },
      global: {
        stubs: {
          IonModal: { template: '<div><slot /></div>' },
          IonContent: { template: '<div><slot /></div>' },
          IonIcon: true,
          SafeAreaStrip: true,
          QrScannerModal: {
            name: 'QrScannerModal',
            props: ['isOpen'],
            template: '<div data-testid="qr-scanner-stub" />',
          },
        },
      },
    });

    await wrapper.find('[data-testid="open-qr-scanner-btn"]').trigger('click');
    const scanner = wrapper.findComponent({ name: 'QrScannerModal' });
    expect(scanner.props('isOpen')).toBe(true);

    scanner.vm.$emit('scanned', buildCollaLinkQrPayload('https://colla-amiga.cat', 'K7M-4PX'));
    await flushPromises();

    expect(mockPreviewTrustedColla).toHaveBeenCalledWith('https://colla-amiga.cat');
    expect(wrapper.find('[data-testid="colla-preview-card"]').text()).toContain('Colla Amiga');
    const codeInput = wrapper.find('#linked-colla-code').element as HTMLInputElement;
    expect(codeInput.value).toBe('K7M-4PX');
  });

  it('notifies an error when an invalid QR payload is scanned', async () => {
    const wrapper = mount(ConnectCollaLinkModal, {
      props: { isOpen: true },
      global: {
        stubs: {
          IonModal: { template: '<div><slot /></div>' },
          IonContent: { template: '<div><slot /></div>' },
          IonIcon: true,
          SafeAreaStrip: true,
          QrScannerModal: {
            name: 'QrScannerModal',
            props: ['isOpen'],
            template: '<div data-testid="qr-scanner-stub" />',
          },
        },
      },
    });

    const scanner = wrapper.findComponent({ name: 'QrScannerModal' });
    scanner.vm.$emit('scanned', 'https://not-a-valid-json-payload.cat');
    await flushPromises();

    expect(mockPreviewTrustedColla).not.toHaveBeenCalled();
    expect(mockNotify).toHaveBeenCalledWith({
      variant: 'danger',
      message: t('adminUsers.linkedColles.scannerInvalidQr'),
    });
  });

  it('does not leak scanned code when URL verification fails', async () => {
    mockPreviewTrustedColla.mockRejectedValueOnce(new Error('Network error'));

    const wrapper = mount(ConnectCollaLinkModal, {
      props: { isOpen: true },
      global: {
        stubs: {
          IonModal: { template: '<div><slot /></div>' },
          IonContent: { template: '<div><slot /></div>' },
          IonIcon: true,
          SafeAreaStrip: true,
          QrScannerModal: {
            name: 'QrScannerModal',
            props: ['isOpen'],
            template: '<div data-testid="qr-scanner-stub" />',
          },
        },
      },
    });

    const scanner = wrapper.findComponent({ name: 'QrScannerModal' });
    scanner.vm.$emit('scanned', buildCollaLinkQrPayload('https://broken-colla.cat', 'OLD-999'));
    await flushPromises();

    await wrapper.find('#linked-colla-url').setValue('https://colla-amiga.cat');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    const codeInput = wrapper.find('#linked-colla-code').element as HTMLInputElement;
    expect(codeInput.value).toBe('');
  });
});

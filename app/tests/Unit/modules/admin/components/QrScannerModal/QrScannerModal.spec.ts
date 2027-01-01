import { t } from '@shared/modules/i18n/instance';
import QrScannerModal from '@/modules/admin/components/QrScannerModal/QrScannerModal.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockNotify = vi.fn();
const mockPickSingleImage = vi.fn();
const mockDecodeQrFromImageData = vi.fn();
const mockDecodeQrFromImageFile = vi.fn();

vi.mock('@shared', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared')>();
  return {
    ...actual,
    useNotification: () => ({ notify: mockNotify }),
  };
});

vi.mock('@/core/services/imagePicker', () => ({
  pickSingleImage: (prefix: string) => mockPickSingleImage(prefix),
}));

vi.mock('@/core/utils/collaLinkQr', () => ({
  decodeQrFromImageData: (w: number, h: number, data: Uint8ClampedArray) => mockDecodeQrFromImageData(w, h, data),
  decodeQrFromImageFile: (file: File) => mockDecodeQrFromImageFile(file),
}));

const modalStubs = {
  IonModal: { template: '<div><slot /></div>' },
  IonContent: { template: '<div><slot /></div>' },
  IonIcon: true,
  IonSpinner: true,
  SafeAreaStrip: true,
};

describe('QrScannerModal.vue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows camera error when mediaDevices is unavailable', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });

    const wrapper = mount(QrScannerModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    expect(wrapper.find('[data-testid="qr-camera-error"]').text()).toBe(
      t('adminUsers.linkedColles.scannerCameraError'),
    );
  });

  it('shows camera error when getUserMedia rejects', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockRejectedValue(new Error('Permission denied')) },
      configurable: true,
    });

    const wrapper = mount(QrScannerModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    expect(wrapper.find('[data-testid="qr-camera-error"]').text()).toBe(
      t('adminUsers.linkedColles.scannerCameraError'),
    );
  });

  it('starts camera, scans video frame, emits scanned value, and stops tracks', async () => {
    const stopTrack = vi.fn();
    const fakeStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
      configurable: true,
    });

    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: vi.fn().mockReturnValue({ width: 320, height: 240, data: new Uint8ClampedArray(16) }),
    } as unknown as CanvasRenderingContext2D);

    mockDecodeQrFromImageData.mockReturnValueOnce('{"api_url":"https://colla.cat","code":"K7M-4PX"}');

    const wrapper = mount(QrScannerModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    const videoEl = wrapper.find('video').element as HTMLVideoElement;
    Object.defineProperty(videoEl, 'readyState', { value: 4, configurable: true });
    Object.defineProperty(videoEl, 'videoWidth', { value: 320, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 240, configurable: true });

    vi.advanceTimersByTime(300);

    expect(wrapper.emitted('scanned')?.[0]).toEqual(['{"api_url":"https://colla.cat","code":"K7M-4PX"}']);
    expect(wrapper.emitted('update:isOpen')?.[0]).toEqual([false]);
    expect(stopTrack).toHaveBeenCalled();

    wrapper.unmount();
  });

  it('picks image from gallery and emits scanned value or notifies on failure', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });

    const wrapper = mount(QrScannerModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    const pickBtn = wrapper.find('[data-testid="qr-pick-image-btn"]');

    // Cancelled picker returns null
    mockPickSingleImage.mockResolvedValueOnce(null);
    await pickBtn.trigger('click');
    await flushPromises();
    expect(mockDecodeQrFromImageFile).not.toHaveBeenCalled();

    // Image with no QR notifies danger
    const file = new File(['img'], 'qr.png', { type: 'image/png' });
    mockPickSingleImage.mockResolvedValueOnce(file);
    mockDecodeQrFromImageFile.mockResolvedValueOnce(null);
    await pickBtn.trigger('click');
    await flushPromises();
    expect(mockNotify).toHaveBeenCalledWith({
      variant: 'danger',
      message: t('adminUsers.linkedColles.scannerNoQrFound'),
    });

    // Picker throws notifies danger
    mockPickSingleImage.mockRejectedValueOnce(new Error('Picker error'));
    await pickBtn.trigger('click');
    await flushPromises();
    expect(mockNotify).toHaveBeenCalledTimes(2);

    // Valid QR emits scanned and closes modal
    mockPickSingleImage.mockResolvedValueOnce(file);
    mockDecodeQrFromImageFile.mockResolvedValueOnce('{"api_url":"https://colla.cat","code":"AAA-111"}');
    await pickBtn.trigger('click');
    await flushPromises();
    expect(wrapper.emitted('scanned')?.[0]).toEqual(['{"api_url":"https://colla.cat","code":"AAA-111"}']);
    expect(wrapper.emitted('update:isOpen')?.[0]).toEqual([false]);
  });

  it('closes modal when close or cancel button is clicked', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });

    const wrapper = mount(QrScannerModal, {
      props: { isOpen: true },
      global: { stubs: modalStubs },
    });
    await flushPromises();

    await wrapper.find('[data-testid="close-qr-scanner-btn"]').trigger('click');
    await wrapper.find('[data-testid="cancel-qr-scanner-btn"]').trigger('click');

    expect(wrapper.emitted('update:isOpen')).toEqual([[false], [false]]);
  });
});

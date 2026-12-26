import { i18n } from '@/core/i18n';
import { pickSingleImage } from '@/core/services/imagePicker';
import CreateEventModal from '@/modules/events/components/CreateEventModal/CreateEventModal.vue';
import {
  optimizePosterToWebp,
  useNotification,
  VALIDATION_MESSAGES,
  type EventItem,
  type EventType,
  type TrustedColla,
} from '@shared';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/services/imagePicker', () => ({
  pickSingleImage: vi.fn(),
}));

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    optimizePosterToWebp: vi.fn().mockResolvedValue({
      file: new File(['webp'], 'poster.webp', { type: 'image/webp' }),
      previewUrl: 'blob:http://localhost/poster',
    }),
  };
});

describe('CreateEventModal.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useNotification().clearNotifications();
  });

  const mountModal = (
    props: {
      isOpen?: boolean;
      initialType?: EventType;
      event?: EventItem | null;
      linkedCollas?: TrustedColla[];
      isSaving?: boolean;
      errorMessage?: string;
    } = {},
  ) =>
    mount(CreateEventModal, {
      props: {
        isOpen: true,
        ...props,
      },
      global: {
        stubs: {
          'ion-modal': {
            props: ['isOpen'],
            template: '<div v-if="isOpen"><slot /></div>',
          },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
          AppAlert: { template: '<div role="alert"><slot /></div>' },
          AppButton: {
            props: ['type', 'disabled', 'variant'],
            template: '<button :type="type || \'button\'" :disabled="disabled"><slot /></button>',
          },
        },
      },
    });

  it('adapts form fields and title directly from initialType prop', async () => {
    const assaigWrapper = mountModal({ initialType: 'assaig' });

    expect(assaigWrapper.text()).toContain(i18n.global.t('events.createModal.types.assaig.modalTitle'));
    expect(assaigWrapper.find('#create-event-title').exists()).toBe(true);
    expect(assaigWrapper.find('#create-event-deadline').exists()).toBe(false);
    expect(assaigWrapper.find('[data-testid="upload-poster-btn"]').exists()).toBe(false);
    expect(assaigWrapper.find('[data-testid="add-itinerary-btn"]').exists()).toBe(false);

    const reunioWrapper = mountModal({ initialType: 'reunio' });
    expect(reunioWrapper.text()).toContain(i18n.global.t('events.createModal.types.reunio.modalTitle'));

    const trobadaWrapper = mountModal({ initialType: 'trobada' });

    expect(trobadaWrapper.text()).toContain(i18n.global.t('events.createModal.types.trobada.modalTitle'));
    expect(trobadaWrapper.find('#create-event-deadline').exists()).toBe(true);
    expect(trobadaWrapper.find('[data-testid="upload-poster-btn"]').exists()).toBe(true);
    expect(trobadaWrapper.find('[data-testid="add-itinerary-btn"]').exists()).toBe(true);

    await trobadaWrapper.find('[data-testid="create-event-cancel-btn"]').trigger('click');
    expect(trobadaWrapper.emitted('close')).toHaveLength(1);
  });

  it('validates required fields and submits assaig payload cleanly', async () => {
    const wrapper = mountModal({ initialType: 'assaig' });

    await wrapper.find('form').trigger('submit');
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        message: i18n.global.t('events.createModal.requiredFieldsError'),
        variant: 'danger',
      }),
    );
    expect(wrapper.emitted('submit')).toBeUndefined();

    await wrapper.find('#create-event-title').setValue('Assaig setmanal');
    await wrapper.find('#create-event-start-date').setValue('2027-02-10T19:00');
    await wrapper.find('#create-event-location').setValue('Inca');
    await wrapper.find('#create-event-address').setValue('Local colla');

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          type: 'assaig',
          title: 'Assaig setmanal',
          start_date: '2027-02-10T19:00',
          location: 'Inca',
          address: 'Local colla',
          description: null,
        },
      ],
    ]);
  });

  it('supports adding itinerary rows for trobada and emits normalized itinerary', async () => {
    const wrapper = mountModal({ initialType: 'trobada' });

    await wrapper.find('#create-event-title').setValue('24ª Trobada');
    await wrapper.find('#create-event-start-date').setValue('2027-03-15T09:30');
    await wrapper.find('#create-event-location').setValue('Inca');

    await wrapper.find('[data-testid="add-itinerary-btn"]').trigger('click');
    await wrapper.find('[data-testid="itinerary-time-input"]').setValue('09:30h');
    await wrapper.find('[data-testid="itinerary-title-input"]').setValue('Plantada');
    await wrapper.find('[data-testid="itinerary-location-input"]').setValue('Plaça Major');

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      type: 'trobada',
      title: '24ª Trobada',
      itinerary: [{ time: '09:30', title: 'Plantada', location: 'Plaça Major' }],
    });
  });

  it('pre-fills existing event in edit mode and emits remove_image when poster is removed', async () => {
    const existingEvent: EventItem = {
      id: 9,
      title: '24ª Trobada existent',
      description: 'Descripció existent',
      image: '/storage/events/cartell.webp',
      itinerary: [{ time: '10:00h', title: 'Plantada', location: 'Plaça Major' }],
      type: 'trobada',
      start_date: '2027-04-10T10:00:00',
      end_date: '2027-04-10T14:00:00',
      attendance_deadline: '2027-04-08T23:59:00',
      location: 'Inca',
      address: 'Carrer Major',
      map_url: 'https://maps.google.com/?q=Inca',
      is_public: true,
      confirmed: false,
      user_attendance_status: 'pending',
      user_attendance: null,
      attendees_count: 1,
      carriers_count: 1,
      musicians_count: 0,
      created_at: null,
      updated_at: null,
    };

    const wrapper = mountModal({ event: existingEvent });

    expect(wrapper.text()).toContain(i18n.global.t('events.createModal.types.trobada.editModalTitle'));
    expect(wrapper.find('[data-testid="create-event-submit-btn"]').text()).toContain(i18n.global.t('common.save'));
    expect((wrapper.find('#create-event-title').element as HTMLInputElement).value).toBe('24ª Trobada existent');
    expect((wrapper.find('#create-event-location').element as HTMLInputElement).value).toBe('Inca');

    await wrapper.find('[data-testid="remove-poster-btn"]').trigger('click');
    await wrapper.find('#create-event-title').setValue('24ª Trobada editada');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      type: 'trobada',
      title: '24ª Trobada editada',
      location: 'Inca',
      remove_image: true,
    });
  });

  it('disables close, cancel, and submit buttons while saving and shows danger toast on validation error', async () => {
    const wrapper = mount(CreateEventModal, {
      props: {
        isOpen: true,
        initialType: 'assaig',
        isSaving: true,
      },
      global: {
        stubs: {
          'ion-modal': {
            props: ['isOpen', 'backdropDismiss'],
            template: '<div v-if="isOpen"><slot /></div>',
          },
          'ion-content': {
            template: '<div><slot /></div>',
          },
          'ion-icon': true,
          AppButton: {
            props: ['type', 'disabled', 'variant'],
            template: '<button :type="type || \'button\'" :disabled="disabled"><slot /></button>',
          },
        },
      },
    });

    expect((wrapper.find('[data-testid="close-modal-btn"]').element as HTMLButtonElement).disabled).toBe(true);
    expect((wrapper.find('[data-testid="create-event-cancel-btn"]').element as HTMLButtonElement).disabled).toBe(true);
    expect((wrapper.find('[data-testid="create-event-submit-btn"]').element as HTMLButtonElement).disabled).toBe(true);

    await wrapper.setProps({ isSaving: false });
    await wrapper.find('form').trigger('submit');

    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        message: i18n.global.t('events.createModal.requiredFieldsError'),
        variant: 'danger',
      }),
    );
  });

  it('rejects poster images over 5 MB client-side matching backend validation limit', async () => {
    const oversizedPoster = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.webp', { type: 'image/webp' });
    vi.mocked(pickSingleImage).mockResolvedValueOnce(oversizedPoster);

    const wrapper = mountModal({ initialType: 'trobada' });
    await wrapper.find('[data-testid="upload-poster-btn"]').trigger('click');
    await flushPromises();

    expect(optimizePosterToWebp).not.toHaveBeenCalled();
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        message: VALIDATION_MESSAGES.posterMaxSize,
        variant: 'danger',
      }),
    );
  });

  it('shows linked collas selector only for trobada events, supports select all, and emits trusted_colla_ids', async () => {
    const linkedCollas = [
      {
        id: 7,
        name: 'Colla Convidada',
        api_url: 'https://convidada.cat',
        logo_url: null,
        can_send: true,
        can_receive: true,
        last_synced_at: null,
        created_at: null,
        updated_at: null,
      },
      {
        id: 8,
        name: 'Colla Segona',
        api_url: 'https://segona.cat',
        logo_url: null,
        can_send: true,
        can_receive: true,
        last_synced_at: null,
        created_at: null,
        updated_at: null,
      },
    ];

    const nonTrobadaWrapper = mountModal({ initialType: 'assaig', linkedCollas });
    expect(nonTrobadaWrapper.find('[data-testid="linked-collas-section"]').exists()).toBe(false);

    const wrapper = mountModal({ initialType: 'trobada', linkedCollas });
    expect(wrapper.find('[data-testid="linked-collas-section"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="open-share-collas-btn"]').exists()).toBe(true);

    await wrapper.find('[data-testid="open-share-collas-btn"]').trigger('click');
    await flushPromises();

    await wrapper.find('#select-all-collas-toggle').setValue(true);
    await wrapper.find('[data-testid="confirm-collas-picker-btn"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="selected-linked-colla-7"]').text()).toContain('Colla Convidada');
    expect(wrapper.find('[data-testid="selected-linked-colla-8"]').text()).toContain('Colla Segona');

    await wrapper.find('#create-event-title').setValue('Trobada Compartida');
    await wrapper.find('#create-event-start-date').setValue('2026-12-30T10:00');
    await wrapper.find('#create-event-location').setValue('Inca');
    await wrapper.find('form').trigger('submit');

    const submitted = wrapper.emitted('submit')?.[0]?.[0];
    expect(submitted?.trusted_colla_ids).toEqual([7, 8]);
  });
});

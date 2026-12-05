import { mount } from '@vue/test-utils';
import type { EventItem } from '@shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { i18n } from '../../../i18n';
import AttendanceConfirmModal from '../AttendanceConfirmModal.vue';

const userMock = ref({
  id: 1,
  name: 'Miquel',
  surname: 'Pons Gomila',
  email: 'miquel@colla.cat',
  avatar: null,
});

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return { ...actual, useAuth: () => ({ user: userMock }) };
});

const buildEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  title: "23ª Trobada de gegants d'Inca",
  description: 'Descripció de prova.',
  image: null,
  itinerary: [],
  type: 'trobada',
  start_date: '2027-11-10T09:30:00',
  end_date: null,
  attendance_deadline: null,
  location: 'Inca',
  address: 'Plaça de Santa Maria la Major',
  map_url: null,
  is_public: true,
  confirmed: false,
  user_attendance_status: 'pending',
  user_attendance: null,
  attendees_count: 15,
  carriers_count: 10,
  musicians_count: 5,
  attendees: [
    {
      id: 1,
      name: 'Miquel',
      surname: 'Pons Gomila',
      avatar: null,
      companions_count: 0,
      performance_role: 'Portadors',
    },
    {
      id: 2,
      name: 'Maria',
      surname: 'Genovard Martínez',
      avatar: null,
      companions_count: 1,
      performance_role: 'Portadors',
    },
  ],
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('AttendanceConfirmModal.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mountModal = (props: { isOpen?: boolean; event?: EventItem | null; step?: 'confirm' | 'success' } = {}) =>
    mount(AttendanceConfirmModal, {
      props: {
        isOpen: true,
        event: buildEvent(),
        step: 'confirm',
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
          'ion-spinner': true,
          UserAvatar: { template: '<div class="user-avatar-stub" />' },
        },
      },
    });

  it('renders step 1, lets user add, edit, and remove companions inline, and emits confirm with companions count', async () => {
    const event = buildEvent();
    const wrapper = mountModal({ event, step: 'confirm' });

    expect(wrapper.text()).toContain("23ª Trobada de gegants d'Inca");
    expect(wrapper.text()).toContain('Miquel Pons Gomila');
    expect(wrapper.text()).toContain('Inca, Plaça de Santa Maria la Major');

    await wrapper.find('[data-testid="add-companion-btn"]').trigger('click');
    await wrapper.find('[data-testid="add-companion-btn"]').trigger('click');

    const inputs = wrapper.findAll('[data-testid="companion-name-input"]');
    expect(inputs).toHaveLength(2);
    expect(inputs[0].attributes('placeholder')).toBe(i18n.global.t('events.confirmModal.companionPlaceholder'));

    await inputs[0].setValue('Llorenç Gomila Serra');
    await inputs[1].setValue('Sebastia Ramirez Solivelles');
    await inputs[0].setValue('Llorenç Gomila');

    expect((inputs[0].element as HTMLInputElement).value).toBe('Llorenç Gomila');
    expect(wrapper.find('.c-attendance-confirm-modal__companions-badge').text()).toBe('+ 2');
    expect(wrapper.findAll('.c-attendance-confirm-modal__companion-item')).toHaveLength(2);

    await wrapper.findAll('[data-testid="remove-companion-btn"]')[0].trigger('click');
    expect(wrapper.find('.c-attendance-confirm-modal__companions-badge').text()).toBe('+ 1');
    expect(wrapper.findAll('.c-attendance-confirm-modal__companion-item')).toHaveLength(1);

    await wrapper.find('[data-testid="confirm-modal-submit-btn"]').trigger('click');
    expect(wrapper.emitted('confirm')).toEqual([[event, 1]]);
  });

  it('emits close when cancel or close button is clicked in step 1', async () => {
    const wrapper = mountModal({ step: 'confirm' });

    await wrapper.find('[data-testid="confirm-modal-cancel-btn"]').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('renders step 2 success view with expandable scrollable attendees list, copy, and accept button', async () => {
    const attendees = Array.from({ length: 8 }, (_, idx) => ({
      id: idx + 1,
      name: `Membre ${idx + 1}`,
      surname: 'Colla',
      avatar: null,
      companions_count: idx === 1 ? 2 : 0,
      performance_role: 'Portadors',
    }));

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText: writeTextMock } });

    const wrapper = mountModal({ step: 'success', event: buildEvent({ attendees, attendees_count: 15 }) });

    expect(wrapper.text()).toContain(i18n.global.t('events.confirmModal.successTitle'));
    expect(wrapper.find('[data-testid="confirm-success-count"] strong').text()).toBe('15');
    expect(wrapper.findAll('.c-attendance-confirm-modal__attendee')).toHaveLength(6);
    expect(wrapper.find('.c-attendance-confirm-modal__attendees').classes()).not.toContain(
      'c-attendance-confirm-modal__attendees--expanded',
    );

    await wrapper.find('[data-testid="confirm-toggle-full-attendees-btn"]').trigger('click');
    expect(wrapper.findAll('.c-attendance-confirm-modal__attendee')).toHaveLength(8);
    expect(wrapper.find('.c-attendance-confirm-modal__attendees').classes()).toContain(
      'c-attendance-confirm-modal__attendees--expanded',
    );

    await wrapper.find('[data-testid="confirm-copy-attendees-btn"]').trigger('click');
    expect(writeTextMock).toHaveBeenCalled();
    expect(wrapper.emitted('copy-attendees')).toHaveLength(1);

    await wrapper.find('[data-testid="confirm-modal-accept-btn"]').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });
});

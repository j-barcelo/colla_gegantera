import { mount } from '@vue/test-utils';
import type { EventItem } from '@shared';
import { describe, expect, it } from 'vitest';
import { i18n } from '../../../i18n';
import EventDetailModal from '../EventDetailModal.vue';

const sampleEvent: EventItem = {
  id: 1,
  edition: '23ª',
  title: "23ª Trobada de Gegants d'Inca",
  description: 'Descripció de prova.',
  image: null,
  itinerary: [],
  type: 'trobada',
  start_date: '2027-01-10T09:30:00',
  end_date: null,
  attendance_deadline: null,
  location: 'Inca',
  map_url: null,
  is_public: true,
  confirmed: false,
  user_attendance_status: 'pending',
  user_attendance: null,
  attendees_count: 15,
  carriers_count: 6,
  musicians_count: 0,
  attendees: [],
  created_at: null,
  updated_at: null,
};

describe('EventDetailModal.vue', () => {
  const mountModal = (isOpen = true, event: EventItem | null = sampleEvent) =>
    mount(EventDetailModal, {
      props: { isOpen, event },
      global: {
        stubs: {
          'ion-modal': {
            props: ['isOpen'],
            template: '<div v-if="isOpen"><slot /></div>',
          },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
        },
      },
    });

  it('renders EventDetailView with attendance when open and closes on button click', async () => {
    const wrapper = mountModal(true, sampleEvent);

    expect(wrapper.findComponent({ name: 'EventDetailView' }).props('showAttendance')).toBe(true);
    const closeBtn = wrapper.find(`[aria-label="${i18n.global.t('common.close')}"]`);
    await closeBtn.trigger('click');

    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('forwards toggle-status from EventDetailView', async () => {
    const wrapper = mountModal(true, sampleEvent);
    const detailView = wrapper.findComponent({ name: 'EventDetailView' });

    await detailView.vm.$emit('toggle-status', sampleEvent);
    expect(wrapper.emitted('toggle-status')).toEqual([[sampleEvent]]);
  });
});

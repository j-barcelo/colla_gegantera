import { mount } from '@vue/test-utils';
import type { EventItem } from '@shared';
import { describe, expect, it } from 'vitest';
import { t } from '@shared/modules/i18n/instance';
import EventDetailModal from '@/modules/events/components/EventDetailModal/EventDetailModal.vue';

const sampleEvent: EventItem = {
  id: 1,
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
  const mountModal = (isOpen = true, event: EventItem | null = sampleEvent, canManage = false) =>
    mount(EventDetailModal, {
      props: { isOpen, event, canManage },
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
    const closeBtn = wrapper.find(`[aria-label="${t('common.close')}"]`);
    await closeBtn.trigger('click');

    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('forwards update-status from EventDetailView', async () => {
    const wrapper = mountModal(true, sampleEvent);
    const detailView = wrapper.findComponent({ name: 'EventDetailView' });

    await detailView.vm.$emit('update-status', sampleEvent, 'confirmed');
    expect(wrapper.emitted('update-status')).toEqual([[sampleEvent, 'confirmed']]);
  });

  it('shows three-dots actions menu only when canManage is true and emits edit/delete', async () => {
    const memberWrapper = mountModal(true, sampleEvent, false);
    expect(memberWrapper.find('[data-testid="event-actions-btn"]').exists()).toBe(false);

    const adminWrapper = mountModal(true, sampleEvent, true);
    const actionsBtn = adminWrapper.find('[data-testid="event-actions-btn"]');
    expect(actionsBtn.exists()).toBe(true);

    await actionsBtn.trigger('click');
    expect(adminWrapper.find('[data-testid="event-actions-menu"]').exists()).toBe(true);

    await adminWrapper.find('[data-testid="edit-event-btn"]').trigger('click');
    expect(adminWrapper.emitted('edit')).toEqual([[sampleEvent]]);
    expect(adminWrapper.find('[data-testid="event-actions-menu"]').exists()).toBe(false);

    await actionsBtn.trigger('click');
    await adminWrapper.find('[data-testid="delete-event-btn"]').trigger('click');
    expect(adminWrapper.emitted('delete')).toEqual([[sampleEvent]]);
  });
});

import { pickSingleImage } from '@/core/services/imagePicker';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';

vi.mock('@/core/services/imagePicker', () => ({
  pickSingleImage: vi.fn(),
}));

describe('UserAvatar.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('renders avatar with default image when src is not provided', () => {
    const wrapper = mount(UserAvatar, {
      props: {
        alt: 'Usuari Joan',
      },
    });

    const img = wrapper.find('img');
    expect(img.attributes('alt')).toBe('Usuari Joan');
    expect(img.attributes('src')).toBeTruthy();
  });

  it('renders custom image src when provided', () => {
    const wrapper = mount(UserAvatar, {
      props: {
        src: 'https://cdn.colla.cat/avatar.jpg',
        size: 'sm',
      },
    });

    const img = wrapper.find('img');
    expect(img.attributes('src')).toBe('https://cdn.colla.cat/avatar.jpg');
  });

  it('shows editable button when editable prop is true', async () => {
    const wrapper = mount(UserAvatar, {
      props: {
        editable: true,
      },
    });

    const editButton = wrapper.find('[data-testid="edit-avatar-badge"]');
    expect(editButton.exists()).toBe(true);
  });

  it('picks a file with imagePicker and emits selectFile event', async () => {
    const dummyFile = new File(['image-content'], 'avatar.png', { type: 'image/png' });
    vi.mocked(pickSingleImage).mockResolvedValueOnce(dummyFile);

    const wrapper = mount(UserAvatar, {
      props: {
        editable: true,
      },
    });

    await wrapper.find('[data-testid="edit-avatar-badge"]').trigger('click');
    await flushPromises();

    expect(pickSingleImage).toHaveBeenCalledWith('avatar');
    expect(wrapper.emitted('selectFile')?.[0]).toEqual([dummyFile]);
  });
});

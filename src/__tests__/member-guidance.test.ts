import { fireEvent, render, screen } from '@testing-library/react-native';
import { createElement } from 'react';

import { MeetingGuidance } from '@/components/meeting-guidance';
import { Avatar } from '@/components/ui/avatar';

jest.mock('@/components/ui/app-icon', () => ({ AppIcon: () => null }));

describe('First meetings and member identity', () => {
  it.each(['activity', 'invitations'] as const)('US-10 shows all four choices on %s', async (context) => {
    await render(createElement(MeetingGuidance, { context }));
    expect(screen.getByTestId(`${context}-safety-guidance`)).toBeTruthy();
    expect(screen.getByText(/Meet in public/)).toBeTruthy();
    expect(screen.getByText(/Tell someone where/)).toBeTruthy();
    expect(screen.getByText(/keep your own transport options/)).toBeTruthy();
    expect(screen.getByText(/leave whenever you want/)).toBeTruthy();
  });

  it('US-13 shows initials when a photo is absent or fails to load', async () => {
    const profile = { name: 'Jonas Weber', initials: 'JW', avatarColor: '#597B57' };
    // The labelled wrapper is accessible. Its decorative image is intentionally hidden.
    const photoOptions = { includeHiddenElements: true };
    const view = await render(createElement(Avatar, { profile, testID: 'avatar' }));
    expect(screen.getByText('JW')).toBeTruthy();
    expect(screen.queryByTestId('avatar-photo', photoOptions)).toBeNull();

    const avatarUrl = 'https://images.invalid/jonas.png';
    await view.rerender(
      createElement(Avatar, { profile: { ...profile, avatarUrl }, testID: 'avatar' }),
    );
    const image = screen.getByTestId('avatar-photo', photoOptions);
    expect(image.props.source).toEqual({ uri: avatarUrl });
    await fireEvent(image, 'error', { nativeEvent: { error: 'Unavailable' } });
    expect(screen.queryByTestId('avatar-photo', photoOptions)).toBeNull();
    expect(screen.getByText('JW')).toBeTruthy();
  });
});

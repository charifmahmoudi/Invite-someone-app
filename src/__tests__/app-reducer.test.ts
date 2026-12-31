import { appReducer, createInitialState } from '@/domain/app-reducer';
import { createSeedData, DEMO_USER_ID } from '@/data/seed';
import type { Activity, Invitation } from '@/types/domain';

describe('core user story state transitions', () => {
  const readyState = () => ({
    ...createInitialState(createSeedData()),
    hydrated: true,
    session: { userId: DEMO_USER_ID, mode: 'demo' as const },
  });

  it('US-04 creates a hosted activity at the top of the feed', () => {
    const activity: Activity = {
      id: 'activity-new',
      hostId: DEMO_USER_ID,
      title: 'Tiny museum visit',
      description: 'A one-hour gallery visit with a coffee afterward for anyone who wants to stay.',
      category: 'Arts',
      startAt: new Date(Date.now() + 86_400_000).toISOString(),
      location: 'Local museum',
      city: 'Berlin',
      capacity: 4,
      attendeeIds: [DEMO_USER_ID],
      invitedIds: [],
      visibility: 'community',
      vibe: 'Easygoing',
      createdAt: new Date().toISOString(),
    };
    const next = appReducer(readyState(), { type: 'create-activity', activity });
    expect(next.activities[0]).toEqual(activity);
    expect(next.activities[0].attendeeIds).toContain(DEMO_USER_ID);
  });

  it('US-05 records sent invitations on the activity', () => {
    const invitation: Invitation = {
      id: 'invite-new',
      activityId: 'activity-games',
      senderId: DEMO_USER_ID,
      receiverId: 'profile-maya',
      status: 'pending',
      message: 'Would you like to join?',
      createdAt: new Date().toISOString(),
    };
    const next = appReducer(readyState(), { type: 'send-invitations', invitations: [invitation] });
    expect(next.invitations[0]).toEqual(invitation);
    expect(next.activities.find((item) => item.id === 'activity-games')?.invitedIds).toContain(
      'profile-maya',
    );
  });

  it('US-06 adds an accepting invitee to attendees exactly once', () => {
    const state = readyState();
    const first = appReducer(state, {
      type: 'respond-invitation',
      invitationId: 'invite-walk-me',
      status: 'accepted',
      respondedAt: new Date().toISOString(),
    });
    const second = appReducer(first, {
      type: 'respond-invitation',
      invitationId: 'invite-walk-me',
      status: 'accepted',
      respondedAt: new Date().toISOString(),
    });
    const attendees = second.activities.find((item) => item.id === 'activity-walk')!.attendeeIds;
    expect(attendees.filter((id) => id === DEMO_USER_ID)).toHaveLength(1);
  });

  it('US-06 releases a cancelled invitation without changing attendance or another invite', () => {
    const state = readyState();
    const cancel = {
      type: 'respond-invitation',
      invitationId: 'invite-games-nadia',
      status: 'cancelled',
      respondedAt: new Date().toISOString(),
    } as const;
    const next = appReducer(state, cancel);
    const games = next.activities.find((item) => item.id === 'activity-games')!;
    expect(games.invitedIds).toContain('profile-sofia');
    expect(games.invitedIds).not.toContain('profile-nadia');
    expect(games.attendeeIds).toEqual(
      state.activities.find((item) => item.id === games.id)!.attendeeIds,
    );
    expect(appReducer(next, { ...cancel, status: 'accepted' })).toBe(next);
  });

  it('US-06 does not add a declining invitee', () => {
    const next = appReducer(readyState(), {
      type: 'respond-invitation',
      invitationId: 'invite-walk-me',
      status: 'declined',
      respondedAt: new Date().toISOString(),
    });
    expect(next.activities.find((item) => item.id === 'activity-walk')?.attendeeIds).not.toContain(
      DEMO_USER_ID,
    );
  });

  it('US-07 joins a discoverable activity without duplicate attendance', () => {
    const first = appReducer(readyState(), {
      type: 'join-activity',
      activityId: 'activity-sketch',
      userId: DEMO_USER_ID,
    });
    const second = appReducer(first, {
      type: 'join-activity',
      activityId: 'activity-sketch',
      userId: DEMO_USER_ID,
    });
    const attendees = second.activities.find((item) => item.id === 'activity-sketch')!.attendeeIds;
    expect(attendees.filter((id) => id === DEMO_USER_ID)).toHaveLength(1);
  });

  const save = {
    type: 'set-saved' as const,
    activityId: 'activity-walk',
    userId: DEMO_USER_ID,
    saved: true,
  };

  it('US-08 applies each confirmed bookmark state idempotently', () => {
    const saved = appReducer(readyState(), save);
    expect(saved.savedActivityIds).toContain('activity-walk');
    expect(appReducer(saved, save)).toEqual(saved);
    const unsaved = appReducer(saved, { ...save, saved: false });
    expect(unsaved.savedActivityIds).not.toContain('activity-walk');
    expect(appReducer(unsaved, { ...save, saved: false })).toEqual(unsaved);
  });

  it('US-08 ignores a late bookmark response after sign-out or a member change', () => {
    const state = readyState();
    expect(appReducer(state, { ...save, userId: 'profile-maya' })).toBe(state);
    const signedOut = appReducer(state, { type: 'end-session' });
    expect(appReducer(signedOut, save)).toBe(signedOut);
  });
});

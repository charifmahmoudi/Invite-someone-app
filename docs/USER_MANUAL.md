# Invite MVP user manual

**Start with a plan.** Choose an activity or create one, then decide who might enjoy it. If someone invites you, you get a real time, place and group to consider before you say yes.

**Hosting?** Start at [Create an activity](#us-04--create-an-activity), then [choose whom to invite](#us-05--select-and-invite-recommended-members). **Received an invitation?** Go to [Invites](#us-06--accept-decline-or-cancel-an-invitation) to review your options.

> Android preview. The steps below describe the current app. Evidence pending means the required emulator screenshots have not yet passed review for release.

## Evidence metadata

| Item                | Value                                      |
| ------------------- | ------------------------------------------ |
| Version             | Development                                |
| Git commit          | Pending release review                     |
| GitHub Actions run  | Pending release review                     |
| Android test device | API 34, Pixel 6 emulator                   |

## 1. Authentication and onboarding

### US-01 — Create an account and preferences

**Status:** Evidence pending.

1. On the welcome screen, tap **Create your profile**. Enter your email and a password of at least eight characters. If asked to verify your email, open the verification message and return to the app to check your status.
2. Enter the name you want other members to see and your city. Select **Continue** or **Choose my preferences**, depending on your sign-in method.
3. Pick at least two interests, one time you are usually free, and one type of connection. Tap **Create my profile**. If a field is invalid, correct the message shown near the button and submit again.

Already a member? Tap **I already have an account** and sign in. On **Plans**, look for your name above **What sounds good?** If the app says your email already belongs to an account, use the original sign-in method. Matching email addresses do not merge accounts.

#### What you see after signing in

<img src="./preview/returning-member-plans.png" width="324" alt="Plans for Alex: Create, two new invitations, a game night and the four app tabs above Android navigation." />

In this example, Alex can tap **Create** to start with an idea, or open **Low-stakes game night** to choose people for an existing plan. **2 new invitations** opens plans other people have offered Alex. Opening an invitation does not accept it.

The bottom row belongs to Invite: **Plans**, **People**, **Invites** and **You**. Android’s Back, Home and Overview controls are on a separate row below it.

*Preview from [Android Native Evidence #9](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52873311913), commit [2c3a574](https://github.com/charifmahmoudi/Invite-someone-app/commit/2c3a574857cca817dfddb1c5ba0fe35c57f1b48d). This is a returning test member, not new-account verification.*

## 2. Member profiles

### US-02 — Edit a profile

**Status:** Evidence pending. Screenshots: `evidence/US-02/`.

Open **You → Edit profile**. Update your name, headline, bio, city or preferences. A photo is optional; if you enter a URL, use an HTTPS address. Keep at least two interests and one selection each for availability and connection goals.

Tap **Save profile**. Check the new name and introduction on **You**. If a message appears instead, your change is not confirmed. Correct the highlighted information and try again.

### US-13 — Review a person's profile

**Status:** Evidence pending. Screenshots: `evidence/US-13/`.

In **People**, tap a person to read their introduction, shared interests and availability. Initials can appear instead of a photo. Scroll to **Invite to one of my plans**. Check the title and time before tapping **Invite**, then confirm with **Send invitation** or choose **Cancel**.

If there is no eligible plan, tap **Create a plan**. To write your own invitation note, start from the activity instead.

## 3. People discovery

### US-03 — Discover compatible people

**Status:** Evidence pending. Screenshots: `evidence/US-03/`.

In **People**, search by name, interest or area. For a Saturday walk, try searching for “Outdoors”. Compare shared interests and approximate distance on the cards, then open a profile to check availability. A suggestion is not an invitation: you still choose whom to contact.

### US-11 — Combine discovery filters

**Status:** Evidence pending. Screenshots: `evidence/US-11/`.

Tap **Filters**. Select an interest, then narrow the results by availability, connection goal or verified profiles. Distance options appear when your profile has an approximate area. Selecting several interests includes people who match any of them.

If the list is empty, tap **Clear filters** in the empty state to reset both the search and filters. **Clear** inside the filter panel resets filters only.

### US-12 — Use the approximate-area map

**Status:** Evidence pending. Screenshots: `evidence/US-12/`.

Switch from **List** to **Map** to see the same search in a geographic view. Tap a pin to open the member’s profile and check the area label. Pins represent broad neighbourhoods, not a home or live position. A pin is not a meeting place; use the location in the actual plan.

## 4. Activity creation

### US-04 — Create an activity

**Status:** Evidence pending. Screenshots: `evidence/US-04/`.

1. Open **Plans → Create**. Choose a specific title such as “Neighborhood coffee circle” and describe what people will do. Use at least four characters for the title and twenty for the description.
2. Choose a category, a future date and time, a meeting place and the city. Set the group size from 2 to 30, including yourself, and select a vibe.
3. Choose **Community** for a plan people can discover and join, or **Invite-only** to limit access. Check the details before tapping **Create & invite people**.

The next screen shows your new plan above the recommended invitees. **Skip for now** leaves the plan created without sending invitations. On its detail screen, look for **You’re hosting this plan**.

## 5. Invitations

### US-05 — Select and invite recommended members

**Status:** Evidence pending. Screenshots: `evidence/US-05/`.

After creating a plan, or from **Invite more people** on a plan you host, review **Who might enjoy this?** Search by name, city or interest. Tap a card to select that person; tap it again to remove them. Check the selected count. Members already attending or invited may not appear.

Replace the suggested personal note with your own message, up to 180 characters. For example: “You mentioned wanting to explore the canal. Would you like to join us on Sunday?” Check the number on the **Send** button before tapping it.

Open **Invites → Sent** to check the recipient, plan and note. **Pending** means the person has not answered. It does not reserve a place or mean they have agreed.

### US-06 — Accept, decline, or cancel an invitation

**Status:** Evidence pending. Screenshots: `evidence/US-06/`.

Open **Invites → Received** and tap the plan to review the host, date, meeting place and group. To accept, tap **I’m in**. To decline, tap **Not this time**. You can leave a request pending while you decide.

As a host, open **Sent**, find the correct person and plan, and tap **Cancel invitation** on a pending request. Check that its status becomes **cancelled**. Cancelling one invitation does not cancel the activity.

## 6. Participation and trust

### US-07 — Join a community activity

**Status:** Evidence pending. Screenshots: `evidence/US-07/`.

From **Plans → Discover nearby**, open a community activity with space. Review the details and tap **Join this activity**. Dismiss **You’re in** and check that **You’re going** appears. The plan should now be in **Coming up**.

If you already have an invitation, respond to it instead. A full or invite-only activity does not offer open joining. Saving the activity is not a way to claim a place.

### US-09 — Review hosts and attendees

**Status:** Evidence pending. Screenshots: `evidence/US-09/`.

Open a plan and scroll to **Hosted by** and **Who’s going**. Compare the number attending with the group size and tap a name to read the member’s profile. A reliability score describes past participation; it does not guarantee safety.

If a shared link says the activity is no longer available, check that you are signed in with the account that received the invitation. Ask the host to confirm access. You may not be able to see the plan or its guest list.

## 7. Saved plans and safety

### US-08 — Save an activity

**Status:** Evidence pending. Screenshots: `evidence/US-08/`.

Tap the bookmark on an activity card or at the top of the detail screen. A filled bookmark means saved. Reopen the activity to check its state. Tap the filled bookmark again to remove it. Neither action sends a response to the host.

If you see **Could not save activity** or **Could not remove saved activity**, the change was not confirmed. Check your connection, reopen the plan and check the current bookmark before trying again.

### US-10 — Follow first-meeting safety guidance

**Status:** Evidence pending. Screenshots: `evidence/US-10/`.

Read the guidance near the bottom of **Invites** and under **A comfortable first meeting** in the activity details. Before you accept a first meeting, check that you are comfortable with the venue, group and time. You can decline without sending an explanation.

## Support and limitations

If a connection drops after you submit a change, check the relevant plan or **Invites → Sent** before you repeat it. If the last place was taken, choose another plan. For a sign-in error, check the account and sign-in method you used originally. See the [feature catalogue](./FEATURES.md) for current limitations.

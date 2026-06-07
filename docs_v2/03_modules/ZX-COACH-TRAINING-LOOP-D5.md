# ZX Coach x Training Loop D5

Status: In progress
Date: 2026-06-07

## Contract

- Coach creates an eligible structured plan.
- Training reads the active Coach plan as the weekly training calendar.
- Chat context is optional. If no chat exists, plan generation uses engine/profile/training context only.
- A target week must not already have a draft or active structured training plan.
- On Sunday, next-week plan generation is unlocked only after the final workout in the current active plan has synced/completed.
- From Monday 00:00 onward, current-week plan generation is allowed if no plan exists for that week.
- Provider activity sync writes actuals. Strava is live; Garmin, COROS, and Suunto are later provider adapters.
- `planEngine.js` matches `sessionSignals` to `planItems` for adherence.
- Exporting the active plan into device workout/calendar APIs is a later device-integration phase.

## Current Data Flow

1. Coach builds a structured plan from athlete profile, weekly signals, recent session signals, race context, and optional chat context.
2. The generated document is stored in `users/{uid}/coachPlans` as a draft.
3. Activating the draft archives previous active plans and marks the selected plan as active.
4. Training reads the active plan and displays it as the current weekly calendar.
5. Provider sync writes activities, which are transformed into session signals.
6. Training and Coach reconcile planned sessions against actual session signals.


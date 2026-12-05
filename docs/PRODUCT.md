# Health Track — Product Context

## Vision
Prevento is a personal wellness and health tracking platform built for individuals to unify daily lifestyle metrics, nutrition logging, and AI-assisted wellness insights in one privacy-first application.

## Core Feature Domains

1. **User Registration & Health Profiles**
   - Account creation, authentication, profile setup (age, height, weight units, activity level, personal wellness goals, optional cycle preferences).
2. **Health Dashboard**
   - Daily summary of hydration, steps/activity, sleep, calories/macros, weight trend, exercise, and upcoming reminders.
3. **Hydration Tracking**
   - Water/fluid intake logging, daily targets, quick-add presets, and daily totals.
4. **Steps & Activity Tracking**
   - Daily step counts, active minutes, distance/activity logs, and goal progress.
5. **Sleep Tracking**
   - Sleep duration, bedtime/wake times, sleep quality notes, and consistency trends.
6. **Period Tracking**
   - Cycle start/end logging, symptom/flow notes, cycle length history, and non-clinical cycle window estimates.
7. **Calorie & Nutrition Tracking**
   - Daily calorie budgets, macronutrient breakdowns (protein, carbs, fats), and optional micronutrient tracking.
8. **Weight Tracking**
   - Weight check-ins, unit conversion (kg/lb), moving trends, and goal progress.
9. **Exercise Tracking**
   - Workout logs (type, duration, intensity, estimated energy expenditure) and workout history.
10. **Meal Tracking**
    - Structured meal logging (breakfast, lunch, dinner, snacks), saved/custom foods, and portion editing.
11. **AI Food Recognition**
    - Photo/text-based meal identification with estimated ingredients, portions, and nutrition values requiring user confirmation/editing before saving.
12. **AI Health Assistant**
    - Conversational wellness Q&A grounded in the user's logged data, strictly bounded to educational and lifestyle support.
13. **Personalized Health Insights**
    - Trend summaries and habit correlations derived from the user's own historical logs.
14. **Health History & Progress**
    - Multi-day/weekly/monthly charts, streak/history views, and data exportability.
15. **Reminders & Notifications**
    - Configurable reminders for hydration, meals, weigh-ins, workouts, sleep schedule, and cycle logging.

## Non-Negotiable Privacy, Security & Clinical Safety Boundaries

### Clinical & AI Safety
- **No medical diagnosis or prescription**: AI features (food recognition, assistant, insights) must never diagnose diseases, interpret lab results clinically, prescribe medications/supplements, or override a clinician's advice.
- **Explicit uncertainty & transparency**: AI nutrition estimates and wellness insights must be clearly labeled as estimates/informational only and allow manual user correction.
- **Red-flag handling**: If a user describes urgent/severe symptoms, the assistant must avoid giving medical instructions and direct them to seek qualified medical care.

### Privacy & Security
- **Data sensitivity**: Health, biometric, and cycle data are high-sensitivity personal data.
- **Least privilege & isolation**: Every user record query and mutation must enforce authenticated ownership checks.
- **Minimal exposure**: Never log sensitive health payloads, raw AI prompts containing personal metrics, or auth tokens; sanitize errors returned to clients.
- **Consent & control**: Users must be able to review, edit, and delete logged entries (including AI-generated entries).

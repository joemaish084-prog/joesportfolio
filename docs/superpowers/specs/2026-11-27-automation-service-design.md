# Automation service on /agency/services

Date: 2026-11-27. Status: awaiting approval. Size: small change.

## Intent

List automation as a service on the services page, with its five offers visible:

1. Lead capture and follow-up
2. Bookings and reminders
3. E-commerce follow-up
4. Weekly marketing reports
5. Client onboarding and payment reminders

## Not included

A dedicated automation page, changes to retainer packages, building any actual
automation, and any result figures, client proof or tool names.

## Approaches

- **A. Wide card in the main grid (chosen).** All five offers are visible and the
  card fills its own row. Needs a wide tile layout.
- **B. Small "Also available" card.** Quickest, but only one short line and easy to miss.
- **C. Wide card plus its own page.** Better for search, but needs details about
  delivery, tools and FAQs that are not available yet. Can follow later.

## Card

| Part | Content |
| --- | --- |
| Name | Automation |
| Headline (draft) | Chasing leads, bookings and payments *by hand?* |
| Description (draft) | I set up follow-ups, reminders and reports that run automatically. |
| For (draft) | Businesses doing follow-ups and reminders manually |
| List | The five offers above, worded as written |
| Price | Quoted for your scope |
| Scope, pricing table (draft) | Lead, booking, e-commerce, reporting, onboarding and payment-reminder automations. Third-party tool costs are separate. |
| Button | Discuss automation |

## Behaviour

- The card is the last item in the main grid, after the Free Audit. It spans the
  full row on tablet and desktop: photo beside the text on desktop, with the list
  in two columns. On phones it stacks and the list is one column.
- A new "Automation" filter chip shows only this card, still in the wide layout.
- The button opens `/agency/contact?service=automation#brief`. The WhatsApp
  message there names Automation.
- `/agency/pricing` lists Automation in the single-services table. Its name links
  to the card on the services page.

## Where it changes

- `src/data/services.ts`: new `automation` entry and category, filter chip, grid
  order, and an optional list field for the five offers.
- `src/components/services/ServiceTile.tsx` and `ServicesBento.tsx`: wide layout.
- `src/pages/Agency.tsx`: pricing table row and contact-link name. The reading
  link in `supportingMeta` becomes optional, since no automation article exists.
- `public/media/agency/automation-480.webp` and `automation-960.webp`: a free
  Pexels stock photo, sized like the others, with descriptive alt text and its
  Pexels ID noted. `scripts/check-agency.mjs` requires both for the card.
- `src/data/services.test.ts`: cover the new category and entry.

## Checks

`npm test`, `npm run lint`, `npm run build`, `npm run check:agency`, then view
the services, pricing and contact pages at phone and desktop widths.

`src/data/blogPosts.ts` has an unrelated uncommitted edit. Leave it alone, and
review any blog summary changes that the build generates.

## Left to the builder

Photo choice, icon, and exact spacing within the existing visual style.

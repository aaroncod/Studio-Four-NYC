# Studio Four NYC - Salesperson Info

This app shows the assigned salesperson name and email in new customer accounts on Orders pages.

## Purpose

- Match a customer's tag to a salesperson record from one shop metafield.
- Render a compact support card when a matching tag exists.
- Render nothing when no matching salesperson tag is found.

## Data source

Use one existing shop metafield:

- Namespace: `salespeople`
- Key: `directory`
- Type: `json`

Sample value:

```json
{
  "sandeep": {
    "name": "Sandeep",
    "email": "sandeep@jeronone.com"
  },
  "anjali": {
    "name": "Anjali",
    "email": "anjali@jeronone.com"
  }
}
```

Customer tags (for example `sandeep`, `anjali`) map directly to keys in this JSON.

## Current behavior

- Heading text: `Here's your Salesperson Info :`
- Name and Email are shown in aligned rows.
- No fallback message is shown.
- Block stays hidden when no matching tag is assigned.

## Credits

Jeronone Technologies Pvt Ltd  
Contact: sandeep@jeronone.com

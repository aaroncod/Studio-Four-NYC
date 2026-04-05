# Studio Four NYC Customer Account App

This Shopify app customizes the Customer Account `Orders` page for Studio Four NYC.

It currently provides:

- a tag-based client page block for `trade`, `pending`, `retail`, and `untagged` customers
- salesperson info sourced from a shop metafield
- clickable inline links in block descriptions using `(Label){https://example.com}`

## Extensions

### 1. `Studio Four NYC`

Customer Account block used for salesperson details.

- Target: `customer-account.order-index.block.render`
- Reads salesperson data from the `salespeople.directory` shop metafield
- Matches customer tags against keys in that JSON

### 2. `Studio Four NYC Client Pages`

Customer Account block used for trade / pending / retail / no-tag messaging.

- Target: `customer-account.order-index.block.render`
- Reads customer tag rules from the `customer_account.tag_rules` shop metafield
- Uses block settings for editable headings and descriptions

## Required shop metafields

### Salesperson directory

- Namespace: `salespeople`
- Key: `directory`
- Type: `json`

Example:

```json
{
  "aaron": {
    "name": "Aaron",
    "email": "aaron@jeronone.com",
    "phone": "+15555551212"
  },
  "david": {
    "name": "David Estes",
    "email": "david@studiofournyc.com",
    "phone": "+15555551212"
  }
}
```

### Client page tag rules

- Namespace: `customer_account`
- Key: `tag_rules`
- Type: `json`

Example:

```json
{
  "tradeTags": ["aaron", "david", "stacy", "breann", "bess", "laurel", "cat", "temp"],
  "pendingTags": ["pending"],
  "retailTags": ["retail"]
}
```

Behavior:

- customer tag matches `tradeTags` -> trade content
- customer tag matches `pendingTags` -> pending content
- customer tag matches `retailTags` -> retail content
- no match -> no-tag content

## Block settings

The `Studio Four NYC Client Pages` block supports these editable settings:

- `Trade: Heading`
- `Trade: Description`
- `Pending: Heading`
- `Pending: Description`
- `Retail: Heading`
- `Retail: Description`
- `No Tag: Heading`
- `No Tag: Description`

Descriptions support:

- blank lines for paragraph breaks
- `**bold**` for inline bold text
- `(Label){https://example.com}` for clickable links

Example:

```text
You are currently logged in as a **retail** client.

If you are a trade client who has not registered with us, please submit our (New Trade Client Registration){https://traderegistration.studiofournyc.com/registration}.
```

## Recommended live setup

Use only one combined message block on the Orders page:

- keep `Studio Four NYC Client Pages`
- remove the old separate `Studio Four NYC` block if you want message + salesperson content to appear as one combined experience

## Development

Run the local development workflow with the custom tunnel:

```bash
npm run dev
```

If the tunnel is needed separately:

```bash
npx localtunnel --port 3001
```

## Credits

Jeronone Technologies Pvt Ltd  
Contact: sandeep@jeronone.com

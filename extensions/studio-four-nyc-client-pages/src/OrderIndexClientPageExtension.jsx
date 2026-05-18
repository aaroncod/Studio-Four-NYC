import {
  BlockStack,
  InlineLayout,
  Link,
  Text,
  View,
  reactExtension,
  useSettings,
} from "@shopify/ui-extensions-react/customer-account";
import { useEffect, useState } from "react";

const PAGE_RULES_NAMESPACE = "customer_account";
const PAGE_RULES_KEY = "tag_rules";

export default reactExtension(
  "customer-account.order-index.block.render",
  () => <OrderIndexClientPageExtension />
);

function OrderIndexClientPageExtension() {
  const settings = useSettings();
  const [state, setState] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPageState() {
      try {
        const nextState = await resolvePageState();

        if (!cancelled) {
          setState(nextState);
        }
      } catch {
        if (!cancelled) {
          setState({
            pageType: "retail",
            salesperson: { name: "", email: "", phone: "" },
          });
        }
      }
    }

    loadPageState();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!state) {
    return null;
  }

  const content = contentForPageType(state.pageType, settings);

  if (!content.heading && !content.paragraphs.length) {
    return null;
  }

  return (
    <View
      border="base"
      cornerRadius="base"
      shadow="none"
      padding="loose"
      background="transparent"
    >
      <BlockStack spacing="loose">
        {content.heading ? (
          <Text emphasis="bold" size="extraLarge">
            {content.heading}
          </Text>
        ) : null}
        {content.paragraphs.map((paragraph, index) => (
          <Paragraph key={`${paragraph}-${index}`} paragraph={paragraph} />
        ))}
        {content.showSalesperson ? (
          <SalespersonDetails salesperson={state.salesperson} />
        ) : null}
      </BlockStack>
    </View>
  );
}

function Paragraph({ paragraph }) {
  const parts = parseInlineFormatting(paragraph);

  return (
    <Text size="base">
      {parts.map((part, index) =>
        part.type === "link" ? (
          <Link key={`${part.label}-${index}`} to={part.url}>
            {part.label}
          </Link>
        ) : part.type === "bold" ? (
          <Text key={`${part.value}-${index}`} emphasis="bold" size="base">
            {part.value}
          </Text>
        ) : (
          part.value
        )
      )}
    </Text>
  );
}

function contentForPageType(pageType, settings) {
  switch (pageType) {
    case "trade":
      return {
        heading: settings.trade_heading || "",
        paragraphs: paragraphsFrom(settings.trade_description),
        showSalesperson: true,
      };
    case "pending":
      return {
        heading: settings.pending_heading || "",
        paragraphs: paragraphsFrom(settings.pending_description),
        showSalesperson: false,
      };
    case "untagged":
      return {
        heading: settings.no_tag_heading || "",
        paragraphs: paragraphsFrom(settings.no_tag_description),
        showSalesperson: false,
      };
    case "retail":
    default:
      return {
        heading: settings.retail_heading || "",
        paragraphs: paragraphsFrom(settings.retail_description),
        showSalesperson: false,
      };
  }
}

function SalespersonDetails({ salesperson }) {
  if (!salesperson.name && !salesperson.email && !salesperson.phone) {
    return null;
  }

  return (
    <BlockStack spacing="base">
      <Text emphasis="bold" size="large">
        Here's your Salesperson Info :
      </Text>
      {salesperson.name ? (
        <SalespersonRow label="Name" value={salesperson.name} />
      ) : null}
      {salesperson.email ? (
        <SalespersonRow
          label="Email"
          value={salesperson.email}
          href={`mailto:${salesperson.email}`}
        />
      ) : null}
      {salesperson.phone ? (
        <SalespersonRow
          label="Phone"
          value={salesperson.phone}
        />
      ) : null}
    </BlockStack>
  );
}

function SalespersonRow({ label, value, href }) {
  return (
    <InlineLayout columns={[56, "fill"]} spacing="base" blockAlignment="center">
      <Text appearance="subdued" size="small">
        {label}
      </Text>
      {href ? (
        <Text size="small">
          <Link to={href}>{value}</Link>
        </Text>
      ) : (
        <Text size="small">{value}</Text>
      )}
    </InlineLayout>
  );
}

async function resolvePageState() {
  const [customerTags, pageRules] = await Promise.all([
    loadCustomerTags(),
    loadPageRules(),
  ]);
  const salesperson = await loadSalespersonDirectoryMatch(customerTags);

  if (matchesAnyRule(customerTags, pageRules.pendingTags)) {
    return { pageType: "pending", salesperson };
  }

  if (matchesAnyRule(customerTags, pageRules.tradeTags)) {
    return { pageType: "trade", salesperson };
  }

  if (matchesAnyRule(customerTags, pageRules.retailTags)) {
    return { pageType: "retail", salesperson };
  }

  return { pageType: "untagged", salesperson };
}

async function loadCustomerTags() {
  const response = await fetch("shopify://customer-account/api/2026-01/graphql.json", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: `query CustomerTags {
        customer {
          tags
        }
      }`,
    }),
  });

  const result = await response.json();
  const tags = result.data?.customer?.tags || [];
  return tags.map(normalizeTag).filter(Boolean);
}

async function loadPageRules() {
  const response = await fetch("shopify://customer-account/api/2026-01/graphql.json", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: `query ClientPageRules {
        shop {
          pageRules: metafield(namespace: "${PAGE_RULES_NAMESPACE}", key: "${PAGE_RULES_KEY}") {
            value
          }
        }
      }`,
    }),
  });

  const result = await response.json();
  const rawValue = result.data?.shop?.pageRules?.value;

  try {
    const parsed = JSON.parse(rawValue || "{}");
    return {
      tradeTags: normalizeRuleList(parsed.tradeTags),
      pendingTags: normalizeRuleList(parsed.pendingTags),
      retailTags: normalizeRuleList(parsed.retailTags),
    };
  } catch {
    return {
      tradeTags: [],
      pendingTags: [],
      retailTags: [],
    };
  }
}

async function loadSalespersonDirectoryMatch(customerTags) {
  const response = await fetch("shopify://customer-account/api/2026-01/graphql.json", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: `query ShopSalespersonDirectory {
        shop {
          salespersonDirectory: metafield(namespace: "salespeople", key: "directory") {
            value
          }
        }
      }`,
    }),
  });

  const result = await response.json();
  const rawValue = result.data?.shop?.salespersonDirectory?.value;
  const directory = parseJsonObject(rawValue);

  for (const tag of [...customerTags].reverse()) {
    const normalizedTag = normalizeTag(tag);
    const entry = directory[normalizedTag] || directory[tag] || null;

    if (entry && typeof entry === "object") {
      return {
        name: entry.name || "",
        email: entry.email || "",
        phone: entry.phone || "",
      };
    }
  }

  return { name: "", email: "", phone: "" };
}

function parseInlineFormatting(value) {
  const pattern = /\(\s*([^)]+?)\s*\)\s*\{\s*([^}]+?)\s*\}|\*\*([^*]+)\*\*/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(value)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        type: "text",
        value: value.slice(lastIndex, match.index),
      });
    }

    if (match[1] && match[2]) {
      parts.push({
        type: "link",
        label: match[1].trim(),
        url: match[2].trim(),
      });
    } else if (match[3]) {
      parts.push({
        type: "bold",
        value: match[3].trim(),
      });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < value.length) {
    parts.push({
      type: "text",
      value: value.slice(lastIndex),
    });
  }

  const normalizedParts = parts.length ? parts : [{ type: "text", value }];
  return normalizedParts.flatMap(linkifyTextPart);
}

function linkifyTextPart(part) {
  if (part.type !== "text" || !part.value) {
    return [part];
  }

  const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
  const fragments = [];
  let lastIndex = 0;
  let match;

  while ((match = emailPattern.exec(part.value)) !== null) {
    if (match.index > lastIndex) {
      fragments.push({
        type: "text",
        value: part.value.slice(lastIndex, match.index),
      });
    }

    fragments.push({
      type: "link",
      label: match[0],
      url: `mailto:${match[0]}`,
    });

    lastIndex = emailPattern.lastIndex;
  }

  if (lastIndex < part.value.length) {
    fragments.push({
      type: "text",
      value: part.value.slice(lastIndex),
    });
  }

  return fragments.length ? fragments : [part];
}

function paragraphsFrom(value) {
  const trimmed = (value || "").trim();

  if (!trimmed) {
    return [];
  }

  return trimmed
    .split(/\n\s*\n/g)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function normalizeRuleList(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map(normalizeTag).filter(Boolean);
}

function parseJsonObject(value) {
  if (!value) {
    return {};
  }

  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function matchesAnyRule(customerTags, ruleTags) {
  return ruleTags.some((ruleTag) => customerTags.includes(ruleTag));
}

function normalizeTag(value) {
  return (value || "").trim().toLowerCase();
}

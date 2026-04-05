// Credits: Jeronone Technologies Pvt Ltd. Contact email: sandeep@jeronone.com
import {
  BlockStack,
  InlineLayout,
  Link,
  Text,
  View,
  reactExtension,
  useAuthenticatedAccountCustomer,
} from "@shopify/ui-extensions-react/customer-account";
import { useEffect, useState } from "react";

export default reactExtension(
  "customer-account.order-index.block.render",
  () => <OrderIndexExtension />
);

function OrderIndexExtension() {
  const customer = useAuthenticatedAccountCustomer();
  const [state, setState] = useState({
    isLoading: true,
    error: "",
    salesperson: {
      name: "",
      email: "",
      phone: "",
    },
  });

  useEffect(() => {
    let cancelled = false;

    async function loadSalesperson() {
      if (!customer?.id) {
        if (!cancelled) {
          setState({
            isLoading: false,
            error: "",
            salesperson: { name: "", email: "", phone: "" },
          });
        }
        return;
      }

      try {
        const matched = await loadShopSalespersonByCustomerKey();

        if (!cancelled) {
          setState({
            isLoading: false,
            error: "",
            salesperson: {
              name: matched?.salesperson?.name || "",
              email: matched?.salesperson?.email || "",
              phone: matched?.salesperson?.phone || "",
            },
          });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            isLoading: false,
            error: error.message,
            salesperson: { name: "", email: "", phone: "" },
          });
        }
      }
    }

    loadSalesperson();

    return () => {
      cancelled = true;
    };
  }, [customer?.id]);

  if (state.isLoading) {
    return null;
  }

  if (state.error) {
    return (
      <View
        border="base"
        cornerRadius="base"
        shadow="base"
        padding="base"
        background="transparent"
      >
        <BlockStack spacing="tight">
          <Text emphasis="bold" size="large">
            Here&apos;s your Salesperson Info :
          </Text>
          <Text size="small" appearance="critical">
            Unable to load salesperson info: {state.error}
          </Text>
        </BlockStack>
      </View>
    );
  }

  if (
    !state.salesperson.name &&
    !state.salesperson.email &&
    !state.salesperson.phone
  ) {
    return null;
  }

  return (
    <View border="base" cornerRadius="base" shadow="base" padding="base" background="transparent">
      <BlockStack spacing="tight">
          <Text emphasis="bold" size="large">Here’s your Salesperson Info :</Text>
          {state.salesperson.name ? (
            <InlineLayout
              columns={[60, "fill"]}
              spacing="none"
              blockAlignment="center"
            >
              <Text appearance="subdued" size="small">Name</Text>
              <Text size="small">{state.salesperson.name}</Text>
            </InlineLayout>
          ) : null}
          {state.salesperson.email ? (
            <InlineLayout
              columns={[60, "fill"]}
              spacing="none"
              blockAlignment="center"
            >
              <Text appearance="subdued" size="small">Email</Text>
              <Link to={`mailto:${state.salesperson.email}`}>
                {state.salesperson.email}
              </Link>
            </InlineLayout>
          ) : null}
            {state.salesperson.phone ? (
            <InlineLayout
              columns={[60, "fill"]}
              spacing="none"
              blockAlignment="center"
            >
                <Text appearance="subdued" size="small">Phone</Text>
                <Link to={`tel:${state.salesperson.phone}`}>
                  {state.salesperson.phone}
                </Link>
              </InlineLayout>
            ) : null}
      </BlockStack>
    </View>
  );
}

async function loadShopSalespersonByCustomerKey() {
  const customerResponse = await fetch(
    "shopify://customer-account/api/2026-01/graphql.json",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `query CustomerSalespersonTags {
          customer {
            tags
          }
        }`,
      }),
    }
  );

  const customerResult = await customerResponse.json();

  if (!customerResponse.ok || customerResult.errors?.length) {
    throw new Error(
      customerResult.errors?.[0]?.message || "Unable to load customer tags"
    );
  }

  const tags = customerResult.data?.customer?.tags || [];
  const directory = await loadSalespersonDirectory();

  for (const tag of [...tags].reverse()) {
    const parsed = getSalespersonFromDirectory(directory, tag);

    if (parsed.name || parsed.email || parsed.phone) {
      return {
        salesperson: parsed,
      };
    }
  }

  return {
    salesperson: { name: "", email: "", phone: "" },
  };
}

async function loadSalespersonDirectory() {
  const shopResponse = await fetch(
    "shopify://customer-account/api/2026-01/graphql.json",
    {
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
    }
  );

  const shopResult = await shopResponse.json();

  if (!shopResponse.ok || shopResult.errors?.length) {
    throw new Error(
      shopResult.errors?.[0]?.message || "Unable to load salesperson directory"
    );
  }

  return parseSalespersonDirectory(
    shopResult.data?.shop?.salespersonDirectory?.value
  );
}

function getSalespersonFromDirectory(directory, tag) {
  const normalizedKey = normalizeMetafieldKey(tag);

  if (!normalizedKey) {
    return { name: "", email: "", phone: "" };
  }

  const entry =
    directory[normalizedKey] ||
    directory[tag] ||
    directory[(tag || "").trim()] ||
    null;

  return normalizeSalespersonDetails(entry);
}

function parseSalespersonDirectory(value) {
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

function normalizeSalespersonDetails(value) {
  if (!value || typeof value !== "object") {
    return { name: "", email: "", phone: "" };
  }

  return {
    name: value?.name || "",
    email: value?.email || "",
    phone: value?.phone || "",
  };
}

function normalizeMetafieldKey(value) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

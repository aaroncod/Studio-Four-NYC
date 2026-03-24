const SALESPERSON_METAFIELDS = [
  { key: "salesperson_name", type: "single_line_text_field" },
  { key: "salesperson_email", type: "single_line_text_field" },
  { key: "salesperson_phone", type: "single_line_text_field" },
];

const CUSTOMER_SALESPERSON_METAFIELDS = [
  { key: "salesperson_id", type: "single_line_text_field" },
  { key: "salesperson_name", type: "single_line_text_field" },
  { key: "salesperson_email", type: "single_line_text_field" },
  { key: "salesperson_phone", type: "single_line_text_field" },
];

export async function syncCustomerSalespersonFromTags(admin, customerId) {
  const response = await admin.request(
    `#graphql
      query GetCustomerTags($id: ID!) {
        customer(id: $id) {
          id
          tags
        }
      }
    `,
    {
      variables: { id: customerId },
    }
  );

  const customer = response.data?.customer;

  if (!customer) {
    return { customer: null, salesperson: null, userErrors: [] };
  }

  const salesperson = await resolveSalespersonReferenceFromCustomerTags(
    admin,
    customer.tags || []
  );
  const result = await assignSalespersonToCustomer(admin, customer.id, salesperson);

  return {
    customer,
    salesperson,
    userErrors: result.userErrors || [],
  };
}

export async function assignSalespersonToCustomer(
  admin,
  customerId,
  salesperson
) {
  const metafields = CUSTOMER_SALESPERSON_METAFIELDS.filter(({ key }) =>
    Boolean(customerFieldValueForKey(key, salesperson))
  ).map(({ key, type }) => ({
    ownerId: customerId,
    namespace: "custom",
    key,
    type,
    value: customerFieldValueForKey(key, salesperson),
  }));
  const metafieldsToDelete = CUSTOMER_SALESPERSON_METAFIELDS.filter(
    ({ key }) => !customerFieldValueForKey(key, salesperson)
  ).map(({ key }) => ({
    ownerId: customerId,
    namespace: "custom",
    key,
  }));

  const responses = [];

  if (metafields.length) {
    const response = await admin.request(
      `#graphql
        mutation SetCustomerSalespersonDetails($metafields: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafields) {
            userErrors {
              field
              message
            }
          }
        }
      `,
      {
        variables: { metafields },
      }
    );

    responses.push(response.data?.metafieldsSet || { userErrors: [] });
  }

  if (metafieldsToDelete.length) {
    const response = await admin.request(
      `#graphql
        mutation DeleteCustomerSalespersonDetails($metafields: [MetafieldIdentifierInput!]!) {
          metafieldsDelete(metafields: $metafields) {
            userErrors {
              field
              message
            }
          }
        }
      `,
      {
        variables: { metafields: metafieldsToDelete },
      }
    );

    responses.push(response.data?.metafieldsDelete || { userErrors: [] });
  }

  return {
    userErrors: responses.flatMap((response) => response.userErrors || []),
  };
}

export async function getSalespersonDetails(admin, orderId) {
  const response = await admin.request(
    `#graphql
      query GetSalespersonDetails($id: ID!) {
        order(id: $id) {
          id
          name
          salespersonName: metafield(namespace: "custom", key: "salesperson_name") {
            value
          }
          salespersonEmail: metafield(namespace: "custom", key: "salesperson_email") {
            value
          }
          salespersonPhone: metafield(namespace: "custom", key: "salesperson_phone") {
            value
          }
        }
      }
    `,
    {
      variables: { id: orderId },
    }
  );

  const order = response.data?.order;

  return {
    order,
    salesperson: {
      name: order?.salespersonName?.value || "",
      email: order?.salespersonEmail?.value || "",
      phone: order?.salespersonPhone?.value || "",
    },
  };
}

export async function setSalespersonDetails(admin, orderId, salesperson) {
  const metafields = SALESPERSON_METAFIELDS.filter(({ key }) =>
    Boolean(salesperson[fieldNameForKey(key)])
  ).map(({ key, type }) => ({
    ownerId: orderId,
    namespace: "custom",
    key,
    type,
    value: salesperson[fieldNameForKey(key)],
  }));
  const metafieldsToDelete = SALESPERSON_METAFIELDS.filter(
    ({ key }) => !salesperson[fieldNameForKey(key)]
  ).map(({ key }) => ({
    ownerId: orderId,
    namespace: "custom",
    key,
  }));

  const responses = [];

  if (metafields.length) {
    const response = await admin.request(
      `#graphql
        mutation SetSalespersonDetails($metafields: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafields) {
            metafields {
              key
              namespace
              value
            }
            userErrors {
              field
              message
            }
          }
        }
      `,
      {
        variables: { metafields },
      }
    );

    responses.push(response.data?.metafieldsSet || { userErrors: [] });
  }

  if (metafieldsToDelete.length) {
    const response = await admin.request(
      `#graphql
        mutation DeleteSalespersonDetails($metafields: [MetafieldIdentifierInput!]!) {
          metafieldsDelete(metafields: $metafields) {
            deletedMetafields {
              key
              namespace
              ownerId
            }
            userErrors {
              field
              message
            }
          }
        }
      `,
      {
        variables: { metafields: metafieldsToDelete },
      }
    );

    responses.push(response.data?.metafieldsDelete || { userErrors: [] });
  }

  return {
    userErrors: responses.flatMap((response) => response.userErrors || []),
  };
}

function fieldNameForKey(key) {
  switch (key) {
    case "salesperson_name":
      return "name";
    case "salesperson_email":
      return "email";
    case "salesperson_phone":
      return "phone";
    default:
      return key;
  }
}

function customerFieldValueForKey(key, salesperson) {
  switch (key) {
    case "salesperson_id":
      return salesperson.id || "";
    case "salesperson_name":
      return salesperson.name || "";
    case "salesperson_email":
      return salesperson.email || "";
    case "salesperson_phone":
      return salesperson.phone || "";
    default:
      return "";
  }
}

async function resolveSalespersonReferenceFromCustomerTags(admin, tags) {
  const matchedReference = await resolveSalespersonReferenceFromShopMetafields(
    admin,
    tags
  );

  if (matchedReference) {
    return {
      id: matchedReference.id,
      name: "",
      email: "",
      phone: "",
    };
  }

  return {
    id: "",
    name: "",
    email: "",
    phone: "",
  };
}

async function resolveSalespersonReferenceFromShopMetafields(admin, tags) {
  const normalizedTags = [...(tags || [])]
    .map((tag) => tag?.trim?.())
    .filter(Boolean)
    .reverse();

  for (const tag of normalizedTags) {
    const key = normalizeSalespersonMetafieldKey(tag);

    if (!key) continue;

    const response = await admin.request(
      `#graphql
        query ResolveSalespersonByTag($key: String!) {
          shop {
            salesperson: metafield(namespace: "salespeople", key: $key) {
              value
            }
          }
        }
      `,
      {
        variables: { key },
      }
    );

    const details = parseSalespersonDetails(
      response.data?.shop?.salesperson?.value
    );

    if (details) {
      return {
        id: key,
        ...details,
      };
    }
  }

  return null;
}

function normalizeSalespersonMetafieldKey(tag) {
  return (tag || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseSalespersonDetails(value) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value);

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    return {
      name: parsed.name || "",
      email: parsed.email || "",
      phone: parsed.phone || "",
    };
  } catch {
    return null;
  }
}

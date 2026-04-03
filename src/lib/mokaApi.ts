/**
 * Moka POS API Client
 * Uses static Bearer access token from env.
 * Env vars: MOKA_ACCESS_TOKEN, MOKA_BUSINESS_ID, MOKA_OUTLET_ID
 *
 * Real API docs: https://developer.gobiz.com/docs/api/mokapos-integration/
 */

const MOKA_BASE_URL = process.env.MOKA_API_BASE_URL || "https://api.mokapos.com";

function getMokaToken(): string {
    const token = process.env.MOKA_ACCESS_TOKEN;
    if (!token) throw new Error("MOKA_ACCESS_TOKEN must be set in .env");
    return token;
}

/** Generic Moka API GET request */
async function mokaGet(path: string, params?: Record<string, string>) {
    const token = getMokaToken();
    const url = new URL(`${MOKA_BASE_URL}${path}`);
    if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

    const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Moka API ${res.status}: ${text}`);
    }

    return res.json();
}

// ── Types matching real Moka API response ──

export type MokaItemModifier = {
    modifier_name: string;
    modifier_option_name: string;
    price: number;
};

export type MokaTransactionItem = {
    id: number;
    name: string;
    variant_name: string;
    category_name: string;
    quantity: number;
    price: number;
    total_price: number;
    discount_amount: number;
    gross_sales: number;
    net_sales: number;
    modifiers: MokaItemModifier[];
};

export type MokaTransaction = {
    id: string;
    total_collected: number;
    name: string;
    payment_no: string;
    payment_type: string;
    payment_type_label: string;
    subtotal: number;
    discounts: number;
    taxes: number;
    transaction_date: string;
    items: MokaTransactionItem[];
};

/**
 * Fetch all paid transactions from Moka for a date range (auto-paginated).
 * Uses per_page/page pagination (not limit/offset).
 */
export async function fetchMokaTransactions(
    startDate: string,
    endDate: string
): Promise<MokaTransaction[]> {
    const outletId = process.env.MOKA_OUTLET_ID;
    if (!outletId) {
        throw new Error("MOKA_OUTLET_ID must be set");
    }

    const allTransactions: MokaTransaction[] = [];
    let page = 1;
    const perPage = 500;
    let hasMore = true;

    while (hasMore) {
        const response = await mokaGet(
            `/integrations/mokapos/outlets/${outletId}/v1/reporting/transactions`,
            {
                start_date: startDate,
                end_date: endDate,
                per_page: String(perPage),
                page: String(page),
                order: "ASC",
            }
        );

        const txns = response?.data?.transactions || [];
        allTransactions.push(...txns);

        // If we got fewer than perPage, no more pages
        hasMore = txns.length >= perPage;
        page++;

        // Safety: max 20 pages
        if (page > 20) break;
    }

    return allTransactions;
}

/**
 * Aggregate items sold across all transactions.
 * Returns map: itemName → totalQuantitySold
 * Uses real Moka field: item.name (not item_name)
 */
export function aggregateSoldItems(
    transactions: MokaTransaction[]
): Map<string, number> {
    const map = new Map<string, number>();
    for (const txn of transactions) {
        for (const item of txn.items || []) {
            const name = item.name?.trim();
            if (!name) continue;
            map.set(name, (map.get(name) || 0) + item.quantity);
        }
    }
    return map;
}

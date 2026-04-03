/**
 * Moka POS API Client
 * Uses static Bearer access token from env (no OAuth flow needed).
 * Env vars: MOKA_ACCESS_TOKEN, MOKA_BUSINESS_ID, MOKA_OUTLET_ID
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

export type MokaTransactionItem = {
    item_id: string;
    item_name: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
};

export type MokaTransaction = {
    transaction_id: string;
    timestamp: string;
    amount: number;
    payment_method: string;
    items: MokaTransactionItem[];
    total_amount: number;
};

/**
 * Fetch all transactions from Moka for a date range (auto-paginated).
 */
export async function fetchMokaTransactions(
    startDate: string,
    endDate: string
): Promise<MokaTransaction[]> {
    const outletId = process.env.MOKA_OUTLET_ID;
    const businessId = process.env.MOKA_BUSINESS_ID;
    if (!outletId || !businessId) {
        throw new Error("MOKA_OUTLET_ID and MOKA_BUSINESS_ID must be set");
    }

    const allTransactions: MokaTransaction[] = [];
    let offset = 0;
    const limit = 500;
    let hasMore = true;

    while (hasMore) {
        const data = await mokaGet(
            `/integrations/mokapos/outlets/${outletId}/v1/reporting/transactions`,
            {
                start_date: startDate,
                end_date: endDate,
                limit: String(limit),
                offset: String(offset),
            }
        );

        const txns = data?.data?.transactions || [];
        allTransactions.push(...txns);

        hasMore = data?.data?.pagination?.has_more === true;
        offset += limit;

        // Safety: max 10 pages (5000 transactions)
        if (offset > 5000) break;
    }

    return allTransactions;
}

/**
 * Aggregate items sold across all transactions.
 * Returns map: itemName → totalQuantitySold
 */
export function aggregateSoldItems(
    transactions: MokaTransaction[]
): Map<string, number> {
    const map = new Map<string, number>();
    for (const txn of transactions) {
        for (const item of txn.items || []) {
            const name = item.item_name?.trim();
            if (!name) continue;
            map.set(name, (map.get(name) || 0) + item.quantity);
        }
    }
    return map;
}

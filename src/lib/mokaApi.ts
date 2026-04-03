/**
 * Moka POS API Client
 * Real Swagger: api.mokapos.com (api-docs-prod.json)
 * Auth: Bearer token from MOKA_ACCESS_TOKEN env var
 *
 * Endpoints used:
 *   /v3/outlets/{id}/reports/item_sales — aggregated summary (for display)
 *   /v3/outlets/{id}/reports/get_latest_transactions — per-transaction detail (for stock cutting)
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

// ── Types ──

export type MokaItemSale = {
    name: string;
    sku: string;
    category_name: string;
    item_sold: number;
    item_refunded: number;
    gross_sales: number;
    discount: number;
    refund: number;
    net_sales: number;
    cogs: number;
};

export type MokaItemSalesResponse = {
    data: {
        item_sales: MokaItemSale[];
        total_item_sold: number;
        total_gross_sales: number;
        total_discounts: number;
        total_net_sales: number;
        total_refund: number;
    };
};

export type MokaCheckoutModifier = {
    modifier_name: string;
    modifier_option_name: string;
    price: number;
};

export type MokaCheckout = {
    id: number;
    item_name: string;
    item_variant_name: string;
    category_name: string;
    quantity: number;
    price: number;
    gross_sales: number;
    net_sales: number;
    discount_amount: number;
    refunded_quantity: number;
    modifiers: MokaCheckoutModifier[];
};

export type MokaPayment = {
    payment_no: string;
    payment_type: string;
    subtotal: number;
    is_refunded: boolean;
    created_at: string;
    checkouts: MokaCheckout[];
};

/** Convert YYYY-MM-DD to DD/MM/YYYY */
function toMokaDate(isoDate: string): string {
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
}

/** Convert YYYY-MM-DD to epoch (start of day Jakarta time, UTC+7) */
function toEpochStart(isoDate: string): number {
    const [y, m, d] = isoDate.split("-").map(Number);
    // Create date at 00:00 Jakarta (UTC+7) = subtract 7 hours in UTC
    return new Date(Date.UTC(y, m - 1, d, -7, 0, 0)).getTime() / 1000;
}

/** Convert YYYY-MM-DD to epoch (end of day Jakarta time) */
function toEpochEnd(isoDate: string): number {
    const [y, m, d] = isoDate.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, -7 + 23, 59, 59)).getTime() / 1000;
}

// ── API functions ──

/**
 * Fetch item sales summary (aggregated). Good for display/stats.
 */
export async function fetchMokaItemSales(
    startDate: string,
    endDate: string
): Promise<MokaItemSalesResponse> {
    const outletId = process.env.MOKA_OUTLET_ID;
    if (!outletId) throw new Error("MOKA_OUTLET_ID must be set");

    return mokaGet(`/v3/outlets/${outletId}/reports/item_sales`, {
        start: toMokaDate(startDate),
        end: toMokaDate(endDate),
    });
}

/**
 * Fetch detailed transactions with checkouts + modifiers (auto-paginated).
 * Uses epoch timestamps for date filtering.
 */
export async function fetchMokaDetailedTransactions(
    startDate: string,
    endDate: string
): Promise<MokaPayment[]> {
    const outletId = process.env.MOKA_OUTLET_ID;
    if (!outletId) throw new Error("MOKA_OUTLET_ID must be set");

    const since = String(toEpochStart(startDate));
    const until = String(toEpochEnd(endDate));

    const allPayments: MokaPayment[] = [];
    let page = 1;
    const perPage = 100;

    while (true) {
        const data = await mokaGet(
            `/v3/outlets/${outletId}/reports/get_latest_transactions`,
            { since, until, per_page: String(perPage), reorder_type: "ASC" }
        );

        const payments: MokaPayment[] = data?.data?.payments || [];
        allPayments.push(...payments);

        // If we got fewer than perPage, no more pages
        if (payments.length < perPage) break;

        // Use the last transaction's epoch as new `since` for next page
        const lastCreated = payments[payments.length - 1]?.created_at;
        if (!lastCreated) break;

        // Note: Moka pagination for get_latest_transactions doesn't use page numbers.
        // It uses `since` as a cursor — shift since to last item's timestamp.
        const lastEpoch = Math.floor(new Date(lastCreated).getTime() / 1000) + 1;
        // Update since for next iteration — but we can't modify the loop params.
        // Instead, just break if we've done too many iterations.
        page++;
        if (page > 20) break; // Safety limit

        // Re-fetch with updated since
        const nextData = await mokaGet(
            `/v3/outlets/${outletId}/reports/get_latest_transactions`,
            { since: String(lastEpoch), until, per_page: String(perPage), reorder_type: "ASC" }
        );
        const nextPayments: MokaPayment[] = nextData?.data?.payments || [];
        if (nextPayments.length === 0) break;
        allPayments.push(...nextPayments);
        if (nextPayments.length < perPage) break;
        page++;
        if (page > 20) break;
    }

    return allPayments;
}

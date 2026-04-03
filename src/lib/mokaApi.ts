/**
 * Moka POS API Client
 * Real Swagger: api.mokapos.com (api-docs-prod.json)
 * Auth: Bearer token from MOKA_ACCESS_TOKEN env var
 *
 * Key endpoint: GET /v3/outlets/{outlet_id}/reports/item_sales
 *   - Returns aggregated item sales for a date range
 *   - Date format: DD/MM/YYYY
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

/** Convert YYYY-MM-DD to DD/MM/YYYY (Moka date format) */
function toMokaDate(isoDate: string): string {
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
}

/**
 * Fetch item sales summary from Moka for a date range.
 * Returns aggregated: item name → quantity sold (already summed by Moka).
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
 * Fetch transaction count for a date range (for stats display).
 */
export async function fetchMokaTransactionCount(
    startDate: string,
    endDate: string
): Promise<number> {
    const outletId = process.env.MOKA_OUTLET_ID;
    if (!outletId) throw new Error("MOKA_OUTLET_ID must be set");

    const data = await mokaGet(`/v2/outlets/${outletId}/reports/sales_summary`, {
        start: toMokaDate(startDate),
        end: toMokaDate(endDate),
    });

    return data?.data?.number_of_transactions || 0;
}

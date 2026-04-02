// Membership API base URL — set env var MEMBERSHIP_API_URL=https://bigbrewcoffee.id
const BASE_URL = process.env.MEMBERSHIP_API_URL || "https://bigbrewcoffee.id";

export type Reward = {
    type: string;
    stamp: number;
    label: string;
};

export type RewardResult = {
    unclaimed: Reward[];
    total: number;
};

// Module-level session cookie cache
let sessionCookie: string | null = null;

async function authenticate(): Promise<string> {
    const res = await fetch(`${BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: process.env.MEMBERSHIP_API_PASSWORD }),
    });

    if (!res.ok) {
        throw new Error(`Membership auth failed: ${res.status}`);
    }

    const setCookie = res.headers.get("set-cookie");
    if (!setCookie) {
        throw new Error("No session cookie returned from membership API");
    }

    // Extract connect.sid value
    const match = setCookie.match(/connect\.sid=([^;]+)/);
    if (!match) {
        throw new Error("Could not parse connect.sid from set-cookie header");
    }

    sessionCookie = `connect.sid=${match[1]}`;
    return sessionCookie;
}

async function getSessionCookie(): Promise<string> {
    if (sessionCookie) return sessionCookie;
    return authenticate();
}

async function authenticatedFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const cookie = await getSessionCookie();
    const res = await fetch(url, {
        ...options,
        headers: {
            ...options.headers,
            Cookie: cookie,
        },
    });

    // Re-auth on 401 and retry once
    if (res.status === 401) {
        sessionCookie = null;
        const newCookie = await authenticate();
        return fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                Cookie: newCookie,
            },
        });
    }

    return res;
}

export async function addStampsToMembership(phone: string, drinks: number): Promise<boolean> {
    try {
        const res = await authenticatedFetch(`${BASE_URL}/api/admin/member/add-stamps`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone, drinks }),
        });
        return res.ok;
    } catch (error) {
        console.error("[MembershipAPI] addStamps error:", error);
        return false;
    }
}

export async function redeemMemberReward(
    phone: string,
    rewards: Array<{ type: string; stamp: number }>
): Promise<boolean> {
    try {
        const res = await authenticatedFetch(`${BASE_URL}/api/admin/member/redeem`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone, rewards }),
        });
        return res.ok;
    } catch (error) {
        console.error("[MembershipAPI] redeemMemberReward error:", error);
        return false;
    }
}

export async function getMembershipRewards(phone: string): Promise<RewardResult> {
    try {
        const res = await fetch(`${BASE_URL}/api/member/rewards/${encodeURIComponent(phone)}`);
        if (!res.ok) {
            return { unclaimed: [], total: 0 };
        }
        const data = await res.json();
        return {
            unclaimed: Array.isArray(data.unclaimed) ? data.unclaimed : [],
            total: data.total ?? 0,
        };
    } catch (error) {
        console.error("[MembershipAPI] getRewards error:", error);
        return { unclaimed: [], total: 0 };
    }
}

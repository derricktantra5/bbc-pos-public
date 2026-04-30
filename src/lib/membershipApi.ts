import memberDb from './memberDb';
import { prisma } from './prisma';

export type Reward = {
    type: string;
    stamp: number;
    label: string;
};

export type RewardResult = {
    unclaimed: Reward[];
    total: number;
};

function parseJsonArray(raw: string | null | undefined): any[] {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try { return JSON.parse(raw); } catch { return []; }
}

function computeUnclaimed(stamps: number, claimedRewards: string[]): Reward[] {
    const unclaimed: Reward[] = [];
    const currentCycle = Math.floor(stamps / 10) + 1;
    const progress = stamps % 10;

    for (let cycle = 1; cycle <= currentCycle; cycle++) {
        const baseStamp = (cycle - 1) * 10;

        // 25% at stamp 3
        if (cycle < currentCycle || progress >= 3) {
            const stamp = baseStamp + 3;
            const id = `TWENTY_FIVE_${stamp}`;
            if (!claimedRewards.includes(id) && stamps >= stamp) {
                unclaimed.push({ type: 'TWENTY_FIVE', stamp, label: `25% Off (${stamp} stamps)` });
            }
        }

        // 50% at stamp 7
        if (cycle < currentCycle || progress >= 7) {
            const stamp = baseStamp + 7;
            const id = `FIFTY_${stamp}`;
            if (!claimedRewards.includes(id) && stamps >= stamp) {
                unclaimed.push({ type: 'FIFTY', stamp, label: `50% Off (${stamp} stamps)` });
            }
        }

        // Free at stamp 10
        if (cycle < currentCycle || progress >= 10 || (progress === 0 && stamps >= 10)) {
            const stamp = cycle * 10;
            const id = `FREE_${stamp}`;
            if (!claimedRewards.includes(id) && stamps >= stamp) {
                unclaimed.push({ type: 'FREE', stamp, label: `Free Drink (${stamp} stamps)` });
            }
        }
    }

    return unclaimed;
}

export async function getMembershipRewards(phone: string): Promise<RewardResult> {
    try {
        const [rows] = await memberDb.execute<any[]>(
            'SELECT stamps, claimedRewards FROM members WHERE phone = ?',
            [phone]
        );
        if (!rows.length) return { unclaimed: [], total: 0 };

        const row = rows[0];
        const stamps = row.stamps || 0;
        const claimedRewards = parseJsonArray(row.claimedRewards) as string[];
        const unclaimed = computeUnclaimed(stamps, claimedRewards);
        return { unclaimed, total: unclaimed.length };
    } catch (error) {
        console.error('[MembershipAPI] getMembershipRewards error:', error);
        return { unclaimed: [], total: 0 };
    }
}

export async function addStampsToMembership(phone: string, drinks: number): Promise<boolean> {
    try {
        const [rows] = await memberDb.execute<any[]>(
            'SELECT stamps, claimedRewards, purchaseHistory, rewardHistory FROM members WHERE phone = ?',
            [phone]
        );
        if (!rows.length) return false;

        const row = rows[0];
        const oldStamps = row.stamps || 0;
        const newStamps = oldStamps + drinks;
        const claimedRewards = parseJsonArray(row.claimedRewards) as string[];
        const purchaseHistory = parseJsonArray(row.purchaseHistory);
        const rewardHistory = parseJsonArray(row.rewardHistory);

        // Record purchase
        purchaseHistory.push({
            drinks,
            stampsAdded: drinks,
            timestamp: new Date().toISOString(),
            totalStampsAfter: newStamps,
        });

        // Auto-claim newly earned rewards
        const currentCycle = Math.floor(newStamps / 10) + 1;
        for (let cycle = 1; cycle <= currentCycle; cycle++) {
            const baseStamp = (cycle - 1) * 10;
            const milestones: [number, string, string][] = [
                [baseStamp + 3, 'TWENTY_FIVE', '25% Off'],
                [baseStamp + 7, 'FIFTY', '50% Off'],
                [cycle * 10, 'FREE', 'Free Drink'],
            ];
            for (const [stamp, type, label] of milestones) {
                const id = `${type}_${stamp}`;
                if (newStamps >= stamp && !claimedRewards.includes(id)) {
                    claimedRewards.push(id);
                    rewardHistory.push({ type, stamp, label: `${label} (${stamp} stamps)`, timestamp: new Date().toISOString() });
                }
            }
        }

        await memberDb.execute(
            'UPDATE members SET stamps = ?, claimedRewards = ?, purchaseHistory = ?, rewardHistory = ? WHERE phone = ?',
            [newStamps, JSON.stringify(claimedRewards), JSON.stringify(purchaseHistory), JSON.stringify(rewardHistory), phone]
        );

        // Keep local cupCount in sync
        await prisma.member.updateMany({ where: { phone }, data: { cupCount: newStamps } });

        return true;
    } catch (error) {
        console.error('[MembershipAPI] addStampsToMembership error:', error);
        return false;
    }
}

export async function redeemMemberReward(
    phone: string,
    rewards: Array<{ type: string; stamp: number }>
): Promise<boolean> {
    try {
        const [rows] = await memberDb.execute<any[]>(
            'SELECT claimedRewards, rewardHistory FROM members WHERE phone = ?',
            [phone]
        );
        if (!rows.length) return false;

        const row = rows[0];
        const claimedRewards = parseJsonArray(row.claimedRewards) as string[];
        const rewardHistory = parseJsonArray(row.rewardHistory);

        for (const reward of rewards) {
            const id = `${reward.type}_${reward.stamp}`;
            if (!claimedRewards.includes(id)) {
                claimedRewards.push(id);
                const label = reward.type === 'FREE' ? `Free Drink (${reward.stamp} stamps)` :
                    reward.type === 'FIFTY' ? `50% Off (${reward.stamp} stamps)` :
                    `25% Off (${reward.stamp} stamps)`;
                rewardHistory.push({ type: reward.type, stamp: reward.stamp, label, timestamp: new Date().toISOString() });
            }
        }

        await memberDb.execute(
            'UPDATE members SET claimedRewards = ?, rewardHistory = ? WHERE phone = ?',
            [JSON.stringify(claimedRewards), JSON.stringify(rewardHistory), phone]
        );
        return true;
    } catch (error) {
        console.error('[MembershipAPI] redeemMemberReward error:', error);
        return false;
    }
}

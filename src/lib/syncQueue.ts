import { getApiUrl } from "./apiConfig";

export type QueuedRequest = {
    id: string;
    url: string;
    method: string;
    body: any;
    timestamp: number;
    retryCount: number;
};

const QUEUE_KEY = "bbc_sync_queue";
const MAX_RETRIES = 5;

export const getSyncQueue = (): QueuedRequest[] => {
    if (typeof window === "undefined") return [];
    const q = localStorage.getItem(QUEUE_KEY);
    return q ? JSON.parse(q) : [];
};

export const saveSyncQueue = (queue: QueuedRequest[]) => {
    if (typeof window !== "undefined") {
        localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    }
};

export const enqueueRequest = (url: string, method: string, body: any) => {
    const queue = getSyncQueue();
    queue.push({
        id: crypto.randomUUID(),
        url,
        method,
        body,
        timestamp: Date.now(),
        retryCount: 0,
    });
    saveSyncQueue(queue);
};

export const removeRequest = (id: string) => {
    const queue = getSyncQueue();
    saveSyncQueue(queue.filter(req => req.id !== id));
};

let isSyncing = false;

export const processSyncQueue = async () => {
    if (isSyncing) return;
    
    const queue = getSyncQueue().filter(req => req.retryCount < MAX_RETRIES);
    if (queue.length === 0) {
        saveSyncQueue(queue);
        return;
    }

    isSyncing = true;
    let updatedQueue = [...queue];

    try {
        for (const req of queue) {
            try {
                const finalUrl = getApiUrl(req.url);
                
                const res = await fetch(finalUrl, {
                    method: req.method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(req.body)
                });

                if (res.ok) {
                    updatedQueue = updatedQueue.filter(q => q.id !== req.id);
                } else {
                    const match = updatedQueue.find(q => q.id === req.id);
                    if (match) match.retryCount += 1;
                }
            } catch (error) {
                console.error("Failed to sync queued request:", req.id, error);
                const match = updatedQueue.find(q => q.id === req.id);
                if (match) match.retryCount += 1;
            }
        }
    } finally {
        saveSyncQueue(updatedQueue);
        isSyncing = false;
    }
};

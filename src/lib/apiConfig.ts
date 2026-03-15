export const getApiUrl = (path: string) => {
    if (typeof window !== "undefined") {
        // Use environment variable if it exists (e.g. for Capacitor builds targeting production)
        if (process.env.NEXT_PUBLIC_API_URL) {
            // Ensure no double slashes if path starts with /
            const baseUrl = process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
            const apiPath = path.startsWith("/") ? path : `/${path}`;
            return `${baseUrl}${apiPath}`;
        }
    }
    return path;
};

export const fetchApi = async (path: string, options?: RequestInit) => {
    const url = getApiUrl(path);
    return fetch(url, options);
};

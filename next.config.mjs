/** @type {import('next').NextConfig} */
const nextConfig = {
    output: process.env.BUILD_MOBILE === '1' ? 'export' : undefined,
    images: {
        unoptimized: true
    }
};

export default nextConfig;

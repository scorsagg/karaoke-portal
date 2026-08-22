/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',      // This creates the 'out' folder
  trailingSlash: true,
  images: {
    unoptimized: true,   // Required because static sites can't resize images on the fly
  },
};

export default nextConfig;
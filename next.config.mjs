/** @type {import('next').NextConfig} */
const nextConfig = {
  // reactCompiler: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "stagingsuperadmin.tizzygroup.com",
        pathname: "/storage/**",
      },
      {
        protocol: "https",
        hostname: "stagingsuperadmin.tizzygroup.com",
        pathname: "/crm/settings/company-profile/**",
      },
    ],
  },
  reactStrictMode: true,
};

export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Keep the PDF renderer external so its standard fonts load at runtime.
  serverExternalPackages: ['@react-pdf/renderer', 'pdfkit'],
  typescript: {
    tsconfigPath: './tsconfig.json',
  },
};

export default nextConfig;

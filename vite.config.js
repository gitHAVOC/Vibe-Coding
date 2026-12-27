const api = process.env.VITE_API_ORIGIN;
if (process.env.VERCEL && !api)
  throw Error("Set VITE_API_ORIGIN before deploying the live frontend");
if (api && (!api.startsWith("https://") || new URL(api).origin !== api))
  throw Error("Expected HTTPS backend origin without path");
export default {
  build: { rollupOptions: { output: { inlineDynamicImports: true } } },
};

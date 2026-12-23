import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    // Fixed port: the API only allows requests from this origin.
    server: { port: 5173, strictPort: true },
});

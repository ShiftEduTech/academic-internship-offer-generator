import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1000, // Increase limit to 1000 kB (html2pdf.js is large)
    rollupOptions: {
      output: {
        manualChunks: {
          'pdf-engine': ['html2pdf.js'] // Separate html2pdf into its own chunk
        }
      }
    }
  }
});

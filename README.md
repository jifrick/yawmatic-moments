# Yawmatic Moments

A free event poster and agenda maker by Yawmatic. Create an event, choose a design, add an agenda, and download social PNGs or a printable PDF. No account, API key, or paid credits are required.

## Run locally

```sh
npm ci
npm run dev
```

Run `npm test` for form and date validation, and `npm run build` for a production bundle. Deploy the `dist` output as a Vite static site on Vercel.

Draft text is stored in browser local storage and uploaded images in IndexedDB on the same device. Export a backup JSON to move or keep a draft. All poster and PDF rendering happens in the browser. No event information is sent to a server by the app.

Poster PNG: 1080 × 1350; story PNG: 1080 × 1920; PDF: A4 poster and paginated agenda. Online event PDFs include a clickable meeting or registration URL. The designer should review the final output before sharing, especially long event text and links.

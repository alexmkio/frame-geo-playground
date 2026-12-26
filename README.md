# Frame / Geo Studio

A 700c drop-bar geometry playground for exploring frame and component dimensions
around fixed rider contact points. The canvas includes switchable measurement
overlays for BikeGeoCalc Measure, Frame Geometry, Components, Bike Fit, Quick
Fit, and Extra values, inline editing on the drawing, a matching values table,
and BikeGeoCalc-compatible JSON import/export. Millimeter values display and
edit as whole numbers; angles use tenths of a degree.

Hover or focus a diagram value to identify it. Click a value (or focus it and
press Enter) to edit it; Enter or leaving the field applies the edit, and Escape
cancels it. Fit-related values stay read-only while Fit is locked, while frame
and component geometry remains editable.

Use the build name as a profile name and choose **Save** to store the current
geometry and fit in this browser's local storage. Select a saved profile to load
it; saving with a new name creates another profile, while a name already in use
updates that profile. Deleting a profile removes only its saved copy and leaves
the current working setup unchanged. Profiles are local to this browser and are
not synced.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

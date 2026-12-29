# Motion-data site: design

Approved in chat on 2026-12-28.

## Goal
A one-page, futuristic 3D site for a robotics motion-data team, following the supplied sitemap and
matching the look, navigation and motion of avrio.sa. No avrio models, logo, audio or copy are used.

## Stack
Next.js (App Router), Tailwind, React Three Fiber, postprocessing, Motion, Zustand.

## Experience
- Loading screen with an orb and "Enter Experience", then a camera flight into the world.
- One fixed canvas. Wheel, swipe, arrow keys or dots fly the camera to the next section.
- Scrolling past the last section stretches the page and loops to the first.
- Custom cursor, magnetic buttons, word-by-word blur text, optional generated sound.

## Sections
1. Hero: a hand dissolves into motion points and follows the pointer.
2. Data Collection: chest-strap phone on a figure; choosing a device changes the video angle.
3. Tactile Sensing: hand on a cup; press and hold lights the pressure map.
4. Annotation QA: accept or reject labelled clips; the reason is revealed.
5. Jarvis & Humanoid: a slider wipes between a person and a robot making the Hero movement.
6. Results: recorded hours, contributors, QA pass rate.
7. Privacy & consent: bystander faces are masked.
8. Contact, with the footer (Privacy, Terms, gerakyuk.com).

## Data rules
- All copy and pending values live in `lib/content.ts`. A `null` value renders as "Awaiting data".
  Nothing is invented.
- Videos are read from `public/media/{chest,second,third}.mp4`. A missing file shows an animation.

## Geometry
`scripts/bake-models.mjs` meshes signed-distance shapes into skinned binaries in `public/models`.
Hero, tactile, person and robot all use the same hand rig, so the robot truly repeats the Hero motion.

## Quality bar
Works at desktop and mobile sizes, by keyboard, and with reduced motion. Inactive sections are inert.
Build and typecheck pass, and every section is checked in a real browser with no console errors.

## Revision: Gerak Yuk brand, light and dark
- Colours come from the logo: #0f5c2e, #2db84b, #f03a2e. This replaces the periwinkle look.
- Page colours live in `app/globals.css`; 3D colours live in `components/scene/materials.ts` (`palette`, `themed`).
- Theme follows the system until the visitor chooses, then the choice is remembered.
- `Atmosphere.tsx` owns floor, fog, light and shadow. The floor fades to the exact page background.
- One green line with red arrows links the sections, taken from the logo.

## Revision: English and Mandarin
- English is served at `/`, Simplified Chinese at `/zh`, each with its own root layout, `lang` and metadata.
- Every word lives in `copy` in `lib/content.ts`; the `Copy` type makes a missing translation a type error.
- The header toggle switches in place: the URL changes, the 3D scene and current section stay.
- Chinese uses the system typeface (PingFang SC, Microsoft YaHei, Noto Sans SC), so nothing extra is downloaded.

# visionOS design notes — reference for the DeoVR `/vr` experience

Working notes, paraphrased from Apple's Human Interface Guidelines and the visionOS "What's new" page,
plus the WWDC26 spatial-web sessions. Not a copy of Apple's text: read the sources for the full,
authoritative wording. Last checked: 20 Nov 2026.

**Sources**

- HIG — Designing for visionOS: https://developer.apple.com/design/human-interface-guidelines/designing-for-visionos
- HIG sub-pages used: Spatial layout, Eyes, Materials, Immersive experiences, Windows, Ornaments, Gestures, Typography
  (`https://developer.apple.com/design/human-interface-guidelines/<page>`)
- What's new in visionOS: https://developer.apple.com/visionos/whats-new/
- WWDC26 · Explore immersive website environments in visionOS: https://developer.apple.com/videos/play/wwdc2026/320/
- WWDC26 · Design immersive environments for visionOS apps and the spatial web: https://developer.apple.com/videos/play/wwdc2026/234/
- WebKit · Introducing Spatial CSS (developer preview): https://webkit.org/blog/18621/introducing-spatial-css-a-developer-preview/

---

## 1. Numbers at a glance

| What | Value | Source page |
| --- | --- | --- |
| Interactive target spacing | ≥ **60 pt** centre-to-centre | Spatial layout, Eyes |
| Clear space around an interactive item | ≥ **16 pt** | Eyes |
| Default window size | **1280 × 720 pt** | Windows |
| Default window placement | ~**2 m** away → looks ~**3 m** wide | Windows |
| Comfortable distance for long reading / use | ≥ **1 m** | Eyes |
| Body text (visionOS) | default **17 pt**, minimum **12 pt** | Typography |
| Movement boundary in progressive / full immersion | ~**1.5 m** from start position (fades out near it) | Immersive experiences |
| Progressive immersion default range (Digital Crown) | **120°–360°** | Immersive experiences |
| Dimming under clear glass over bright content | ~**35 %** dark layer (cross-platform guidance) | Materials |
| Panorama target for environments | ~**14,400 × 7,200 px**, ~**40 px/degree** | WWDC26 · 234 |
| Visible field when fully immersed | ~**81°** | WWDC26 · 234 |
| Minimum age for Apple Vision Pro | 13+ | Designing for visionOS |

A point in visionOS is an **angle**, not a pixel count: windows keep their apparent size as they move
(dynamic scale).

---

## 2. Core model

- **Infinite canvas.** Apps open in the **Shared Space** (side by side with other apps). An app can move into
  a **Full Space**, where only it runs.
- **Passthrough** is the live view of the room. The Digital Crown controls how much of it is visible, recenters
  content (press and hold) and briefly reveals the room (double-click).
- **Input = eyes + hands.** Look at something, pinch to act (indirect). Direct touch also works for things
  within reach. Apps are **not told where people look** until they tap. Hover highlights are drawn by the system.
- **Comfort comes first.** Content is placed relative to the head at launch so people can stay seated and still.
- **Immersion is a dial, not a switch.** Use the least immersion that serves each moment.

## 3. Windows, volumes, spaces

- **Window** = upright 2D plane on system **glass**, with close button, window bar, resize handles, optional
  toolbar / tab bar / ornaments. Best for familiar, UI-heavy tasks.
- **Volume** = bounded 3D container viewable from any angle (no visible frame). Best for rich 3D objects.
- Keep the glass background. Opaque or removed backgrounds hurt legibility and feel heavy.
- Choose an initial size that fits the content without empty space (wide for media, tall for documents).
  Set min/max sizes so layouts survive resizing.
- Keep 3D inside windows **shallow**; deep content is clipped. Use a volume for depth.
- Don't open extra windows by default; don't build custom window chrome.

## 4. Spatial layout & depth

- **Centre** important content in the field of view. Avoid content that requires turning the head.
- **Don't head-lock** content (fixed to the head). Anchor it in the world.
- Use depth cues (shadow, reflection, colour temperature) and use depth to express **hierarchy**
  (a sheet in front pushes the window back).
- **No depth on text.** Floating text is hard to read. Use depth on large elements (tab bar, toolbar), not tiny ones.
- **Few depth levels.** Refocusing between many planes is tiring.
- In immersive scenes, keep the periphery calm: no bright, high-contrast or fast-moving things at the edges.
- Large content that rises from the floor should sit on a floor-aligned plane.

## 5. Eyes, hover & targets

- Every interactive element gets a **hover (gaze) highlight**. Prefer standard components; custom feedback
  is harder to learn.
- Targets: **≥ 60 pt** between centres, **≥ 16 pt** clear space, no overlaps.
- **Rounded shapes.** Eyes snag on corners, so sharp targets are harder to hold.
- Group multi-part controls inside **one shape** so the whole thing highlights.
- Don't reveal content right next to a button the user is looking at; peripheral motion steals attention.
- Avoid **repeating patterns or textures across the field of view**: they confuse depth perception.
- Custom hover effects run outside the app (no code on gaze). Use them sparingly. Delays: none (e.g. slider knob),
  short (tab expanding), long (tooltip). Keep one primary view stable while it animates.

## 6. Materials, colour, typography

- Windows use system **glass**, which adapts to what is behind it. There is **no Dark Mode** in visionOS.
- Prefer **translucency** over opaque fills. Material weights: **thin** for interactive bits (buttons, selection),
  **regular** for sections (sidebars, grouped lists), **thick** for dark standout elements.
- **Vibrancy** levels for content: primary (labels), secondary (descriptions), tertiary (inactive only).
- Text is **white by default** for maximum contrast on glass. Prefer **2D text**. Use bold for text that isn't
  on a background. Avoid text shadows.
- Avoid ultralight / thin / light weights at small sizes. Use regular → bold. Body text defaults to 17 pt (min 12 pt).
  visionOS also adds *Extra Large Title 1/2* for editorial layouts.
- Labels floating in 3D should turn to face the viewer.

## 7. Ornaments, tab bars, toolbars

- An **ornament** floats just in front of a window's plane, attached to an edge. It moves with the window and
  doesn't scroll with its content. Toolbars, tab bars and video controls are ornaments.
- Put frequent controls there, consistently. Usually keep them visible; hiding them is fine **during video playback**.
- Few ornaments, never wider than the window. Use **borderless buttons**, because the ornament's glass is the surface.
- The tab bar sits vertically on the leading edge and **expands to show labels when looked at**.

## 8. Gestures & input

- **Indirect** (look + pinch) for buttons and common controls: low effort at any distance.
- **Direct** (touch) only for close inspection or game-like interactions; raised arms tire quickly.
- Support all standard gestures (tap, swipe, drag, pinch-hold, double tap, zoom, rotate) in both forms.
- Don't require a particular hand or body position. Offer simpler alternatives to two-hand gestures.
- Keep content away from the palm and wrist (they reveal Home and Control Center). Never anchor UI to hands.
- Don't invent gestures for things a button already does.

## 9. Immersion & comfort

- Start in the Shared Space or a mixed style. **Reserve immersion for meaningful moments**
  (browse in a window, then expand one item).
- Try subtle cues first: dim or tint passthrough (keep tints subtle), motion, scale, spatial audio.
- People choose when to enter or leave. Exit controls must clearly say whether they **go back** or **quit**.
  Don't force people to use system controls to reduce immersion.
- Transitions: **smooth, predictable**, never jarring. Avoid motion without a stationary reference.
- Environments: expansive (small feels claustrophobic), calm, always with a **ground plane**, minimal animation,
  nothing busy at the edges. Prefer lit meshes over a flat 360° image.
- Audio: spatial, atmospheric, no repetitive loops. Duck or stop ambience when other media plays.
- Accessibility: support VoiceOver, Switch Control, Dwell Control, Guided Access, Head Pointer. Always offer more than one way to do things.

---

## 10. What's new — visionOS 27 (whatsnew page)

- **RealityKit**: lighting that falls on real surfaces, projective textures on spotlights, real-time cloth,
  a reverb-mesh API for material-aware spatial audio, efficient **3D Gaussian splats**.
- **Reality Composer Pro 3**: Xcode integration, visual scripting, generative asset tools, live preview on device.
- **Game engines**: PS VR2 Sense controller support for Unity; Godot gains CompositorServices, a RealityKit plugin
  and PHASE audio. Any engine can render into an ImmersiveSpace via CompositorServices.
- **Spatial Preview** (macOS): preview and live-edit spatial photos, **Apple Immersive Video** and USD on Vision Pro,
  with SharePlay.
- **Foveated Streaming** (from 26.4): stream from PC/cloud at full quality only where the user looks.
  Works with NVIDIA CloudXR and OpenXR apps.
- **Object tracking**: higher frame rate, metric-space pose, shared reference objects with iOS, IR/IMU accessories up to 90 Hz.
- **Apple Immersive Video**: live-production camera overrides, real-time Mac → Vision Pro preview, custom
  compositors, **wide-aspect portal** mode (keep a wide portal when leaving full immersion; custom aspect ratios).

## 11. The spatial web (most relevant for a website)

From WWDC26 session 320 and WebKit's Spatial CSS preview:

- **`<model>` element** (generally available in Safari 27): `src` (USDZ) and `environmentmap` (HDR). Inline, it
  scales with CSS and fits its box. Exposes `entityTransform`, `ready`, animations via `play()` / `currentTime`.
- **Immersive website environments**: `model.requestImmersive()` (needs a user gesture) opens a model *around*
  the viewer while the page stays visible. Detect with `document.immersiveEnabled`; track with
  `document.immersiveElement`, the `immersivechange` event and the `:immersive` pseudo-class. It mirrors the
  Fullscreen API. The Digital Crown always exits.
  - Real-world scale, origin at the viewer's feet. Place the subject at eye level; rotate it so the Safari window
    doesn't hide it.
  - `display:none` on the model delays downloading until `requestImmersive()`.
- **Video docking**: calling `requestFullscreen()` on a `<video>` while an environment is open docks it onto a
  screen surface tagged in the USDZ (a cinema / billboard). Fullscreen and immersive can be active together.
- **Performance**: low-poly meshes, few entities, baked lighting with unlit materials, compress with `usdcrush`.
- `<img controls>` gives native fullscreen viewing for panoramas and spatial photos.
- **Spatial CSS** (preview, visionOS 27.3, behind the "CSS Portals" flag): `spatial: portal`, 3D `transform` on
  models, anchor-based snapping, `@environment-map`, `portal-action: orbit`, `requestVolumetricScene()`.
  Draft spec: https://drafts.csswg.org/css-spatial-1/
- **Environment design (session 234)**: layered composition, ~40 px/degree sharpness, ~14,400 × 7,200 px panoramas,
  camera ~1 m high (optional 2 m), consistent light and colour, remove distractions, spatial audio.

> Not covered by these sources: WebXR specifics and 180°/360° playback inside `<video>`. DeoVR's existing WebXR
> path (`navigator.xr`, `immersive-vr`) stays the way into headset playback.

---

## 12. `/vr` design (current)

- **Videos own the space.** A three.js reel fills the screen: one large rounded video panel in the centre,
  neighbours receding at the edges. No container around the videos.
- **Controls live only in glass ornaments**: brand + Exit (top), tab bar (left, labels on hover),
  info card (title, Play, prev/next) and toolbar (search, 180°/360°, ambience, hand control) at the bottom.
- **Browsing**: horizontal scroll or wheel (one panel per gesture), drag/swipe, ← →, prev/next buttons,
  and an opt-in **hand control** (webcam wave, processed locally).
- **Transition**: the leaving panel recedes, dims and blurs progressively while the next one comes into
  focus. Blur is done in the shader with mip-bias sampling, so it costs no extra render pass.

## 13. HIG audit of `/vr` (re-check on every change)

| # | Guideline (source) | Status in `/vr` |
| --- | --- | --- |
| 1 | Centre key content in the field of view (Spatial layout) | ✅ Active video centred in the free band between the ornaments |
| 2 | Calm periphery: no bright, high-contrast or fast motion at the edges (Spatial layout, Immersive) | ✅ Neighbours at the edges are dimmed to 50 % and blurred. Background glows drift over 22–26 s |
| 3 | Avoid repeating patterns across the view (Eyes) | ✅ No dot grid on `/vr`. Only soft gradients and a floor glow |
| 4 | Ground plane / sense of space (Immersive) | ✅ Lit floor ellipse under the reel |
| 5 | Few depth levels (Spatial layout) | ✅ Three: environment → reel (neighbours pushed back) → ornaments |
| 6 | Depth on large elements, never on text (Spatial layout, Typography) | ✅ Panels recede in z. All text is flat, on glass, no shadows |
| 7 | Targets ≥ 60 pt, ≥ 16 pt apart, no overlaps (Spatial layout, Eyes) | ✅ Every button, tab, segment and slider is 60 px tall. Gaps between controls are 16 px. Segment centres sit ≥ 64 px apart |
| 8 | Rounded shapes; one containing shape per control (Eyes) | ✅ Fully rounded pills. The segmented control is one capsule |
| 9 | Hover (gaze) feedback on everything interactive (Eyes) | ✅ Buttons lighten and lift. The centre panel brightens on hover. Tab bar expands to labels |
| 10 | Controls in ornaments, consistent place, borderless inside glass (Ornaments) | ✅ Fixed positions. Buttons have no borders; the glass is the surface |
| 11 | Glass, translucent, not opaque (Materials) | ✅ `backdrop-filter` glass with a light top edge. No opaque panels |
| 12 | White text, regular→bold, ≥ 17 pt body, ≥ 12 pt minimum (Typography) | ✅ 16–19 px at weight 600. Smallest is a 14 px kicker |
| 13 | Smooth, predictable transitions; no jarring motion (Immersive, Designing for visionOS) | ✅ Spring easing. One step per wheel gesture (480 ms lock). Reduced motion: instant snap, no animations |
| 14 | People choose immersion; clear exit that says what it does (Immersive) | ✅ The Ambience dimmer is user-controlled. "Exit VR mode" returns to the site |
| 15 | Prefer indirect input; offer more than one way (Gestures, Eyes) | ✅ Pointer or gaze + pinch, drag, wheel, keyboard, buttons, plus the optional wave |
| 16 | Custom gestures: optional, low effort, feedback, never the only path (Gestures) | ✅ The wave is off by default and needs no specific hand. It shows a live motion ring and an arrow when recognised. All actions also have buttons |
| 17 | Explain sensitive access before asking (Privacy, via Designing for visionOS) | ✅ A visible note explains the camera use before the prompt. Video stays on the device; tracks stop on toggle-off and on unmount |
| 18 | Accessibility (Designing for visionOS) | ✅ Labelled controls. The info card announces the current video (`aria-live`). Keyboard focus rings. The canvas is decorative (`aria-hidden`) |
| 19 | Don't head-lock content (Spatial layout) | ➖ Not applicable to a flat web page. In a headset the page is a window the system places in the world |

### Cinematic view (closed fist or the toolbar "Cinematic view" button)

| # | Guideline (source) | Status |
| --- | --- | --- |
| 20 | Reserve bigger immersion for meaningful moments; people choose it (Immersive) | ✅ Opened only on request: fist, toolbar button. Leave with a second fist, "Back to reel" or Esc |
| 21 | Smooth, predictable transitions (Immersive) | ✅ Reel blurs and fades out while the hero crossfades in. The view stays mounted, so closing is a fade, not a cut |
| 22 | Legible text over imagery: flat, white, on a calm background (Typography, Materials) | ✅ Left and bottom scrims, hero dimmed to 86 %. 76 px title capped at 3 lines |
| 23 | One focal point; calm periphery (Spatial layout) | ✅ One hero. The row shows a single highlighted card. The second row only peeks in, at 75 % opacity |
| 24 | Targets ≥ 60 pt (Spatial layout) | ✅ Cards are ≥ 240 × 135 px and buttons are 60 px, with 16–24 px gaps |
| 25 | Custom gesture is optional, with feedback and an alternative (Gestures) | ✅ The toolbar button does the same thing. A glass toast confirms "Cinematic view" / "Back to reel". The fist must be held ~200 ms, and the hand has to open before it counts again |

| 26 | One window, centred, glass edge, with a window bar (Windows) | ✅ The room photo is the environment. A single glass window sits centred in it, with a handle bar underneath. The selected video fills the window |
| 27 | Dim or tint the surroundings subtly, under the person's control (Immersive) | ✅ The room is dimmed to 32–82 % depending on Ambience, with a soft vignette. No colour tint |
| 28 | Don't head-lock content (Spatial layout) | ✅ The window is **world-anchored**. Turning the head pans across a 2.5:1 room panorama (look right → see the right side), up to the image's overflow. The window slides with the room (×1.15, since it is nearer) and turns in perspective (≤ 14°) as you look away, the way a visionOS window stays put in the room. Head input comes from the webcam face position (amplified ×1.8), else device tilt, else the pointer. The pointer pauses while over the window so targets never drift away, except at the screen edges. Off with reduced motion |
| 29 | Environment images: sharp, consistent light, low cost (WWDC26 · 234) | ✅ The 2.3 MB panorama PNG is re-encoded to WebP at 1400/2000 px (57/108 KB) with a JPEG fallback. It loads when `/vr` opens, so the switch never waits. Movement uses `translate`/`transform` only, so it stays on the compositor |

| 30 | Menus: system-style pop-up, glass, large rows (Pop-up buttons, Menus) | ✅ Sections (For You · Trending · New) live in a pop-up on the window title: chevron, a glass menu floating in front, 52 px rows with a check on the current item and an icon. It closes on select, outside tap or Esc (Esc closes only the menu). A segmented control would also suit 3 options; the pop-up keeps the bar quieter |
| 31 | Restraint: one top bar, one primary action, three vibrancy levels (Materials, Typography) | ✅ Top bar: back · section pop-up · search · nothing else. The hero has one line of details and a single Play button. Cards use title 15 px / details 13 px at tertiary opacity |
| 32 | Window bar with close (Windows) | ✅ A dot (60 px hit area) plus the handle under the window. The dot closes the cinematic view |

### Gesture set (Hand control, opt-in)

| Gesture (viewer's view) | Action | Alternative without the camera |
| --- | --- | --- |
| One open hand, right → left | Next video | → key, wheel/scroll, drag, Next button |
| One open hand, left → right | Previous video | ← key, wheel/scroll, drag, Previous button |
| Closed fist (held ~200 ms) | Switch default ↔ cinematic | Toolbar "Cinematic view" button, Esc / back to leave |
| Two fingers ✌️ moving down / up | Less / more environment (darker and blurred / clearer) | ↑ / ↓ keys, Ambience slider |
| Both hands pinching, moving apart / together (cinematic) | Window nearer / farther (0.65–1.2×) | + / − keys |

| # | Guideline (source) | Status |
| --- | --- | --- |
| 33 | Feedback for continuous gestures (Gestures) | ✅ A transient glass HUD near the top shows a low and a high icon, a row of 14 DeoVR dots and a percentage. It fades after 1.2 s |
| 34 | Avoid ambiguous or conflicting gestures (Gestures) | ✅ Two hands visible: only the pinch-zoom is read. ✌️ only changes the environment. Swipes need an open hand. One-hand push/pull only counts while the hand stays in place (a size change of more than 14% with little sideways drift), so a swipe never moves the window. The fist needs a hold and must be released before it counts again |
| 35 | Two-hand gestures: offer a simpler alternative; avoid tiring poses (Gestures) | ✅ One open hand toward / away from the camera moves the window farther / nearer, a one-hand alternative to the two-hand pinch. Keys and the slider cover every continuous gesture. All gestures are short and work at rest height |
| 36 | Dim surroundings subtly (Immersive) | ✅ Environment level 0–100 % maps to room brightness and saturation. Blur only starts below 50 %, so the default stays sharp |

| 37 | Gestures and head input must not fight (Gestures, Spatial layout) | ✅ "Look, then act": while any hand is in view, and for 0.5 s after, head parallax holds still. Swipes are measured relative to the face, so body sway cancels out. They must be mostly horizontal (|dy| < ½|dx|) and travel ≥ 30 % of the frame. Head input has a deadzone (8 %) and a gentler gain (×1.4) |

**Hand recognition**: MediaPipe Gesture Recognizer (`@mediapipe/tasks-vision` 1.2.2), loaded only when
Hand control is turned on, tracking up to two hands. The WebAssembly files are served from `/mediapipe`. The model
(`gesture_recognizer.task`, plus `blaze_face_short_range.tflite` for head parallax) is downloaded from Google's model CDN. Camera frames are processed in the page
and never uploaded. If the model can't load, hand control falls back to motion-only waves (no fist).

**Known gaps, intentional for now**

- The custom wave duplicates next/prev, which the HIG generally discourages. It is kept because it was
  explicitly requested, and it stays opt-in.
- Thumbnails are 420 × 252 px, so the full-bleed centre panel looks soft. Higher-resolution posters would fix it.
- Real gaze is not exposed to web pages, so "gaze" hover relies on the browser's pointer/hover emulation.

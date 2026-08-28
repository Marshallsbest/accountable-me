# Accountable Me

Accountable Me is an interactive accountability mindmap and timeline tracker. It helps users break a difficult situation into contributing factors, reflect on the choices and circumstances around those factors, and see how their entries develop over time.

## What It Is Used For

The app is designed for personal reflection and structured accountability. Users can:

- Build a visual map of an issue and the child factors connected to it.
- Add multiple sibling nodes to the same parent.
- Record a date for every construction and reflection entry.
- Switch to Reflection mode for category-specific prompts.
- Create nuanced-colored reflection children from those prompts.
- Review all entries in chronological Timeline mode.
- Pan, zoom, and customize the map appearance.
- Enable Map editing mode when they intentionally want to delete a branch.

This is a self-reflection tool, not a replacement for professional medical, mental health, legal, or financial advice.

## Current Modes

- **Construction**: Create and organize the main map using dated nodes.
- **Reflect**: Select a node, answer a relevant prompt, and add a more detailed child node.
- **Timeline**: Review the complete map history by date.

## Technology

The frontend remains a lightweight browser application:

- Vue 3 loaded through a native browser ES module import map.
- Tailwind CSS v4 loaded through its standalone browser compiler.
- Plain HTML, JavaScript, and CSS with no frontend build step.
- Browser `localStorage` for map and appearance settings.
- HTML canvas for the interactive mindmap.
- Capacitor for the Android app wrapper.

The app can be opened directly as a local HTML file for browser testing. The Vue and Tailwind CDN dependencies require internet access.

## Browser Testing

Open `index.html` in a browser, or use a standard local web view.

## Android Testing

The Android wrapper is configured with Capacitor. Install Android Studio with the Android SDK and a supported JDK, then run:

```powershell
npm install
npm run android:sync
npm run android:open
```

To build a debug APK:

```powershell
npm run android:build
```

The APK is generated under `android/app/build/outputs/apk/debug/`.

See [ANDROID.md](ANDROID.md) for additional Android setup details.

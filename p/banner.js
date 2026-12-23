// Safari's own "Open in app" banner, handed this very post. It reads the tag
// while the page loads, so this runs before everything else.
if (/^#[\w-]{8,16000}$/.test(location.hash)) {
    const meta = document.createElement("meta");
    meta.name = "apple-itunes-app";
    meta.content = `app-id=6818956919, app-argument=swaylia://post${location.hash}`;
    document.head.append(meta);
}

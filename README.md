# WordPress Image Bookmarks

Let readers save individual photos from your WordPress posts. A floating gallery keeps their picks together across the site, so they can reopen a photo and jump straight back to it.

[Download plugin ZIP](https://github.com/codeaurdaniyal/wordpress-image-bookmarks/archive/refs/heads/main.zip) · [Try the live demo](https://trendinghairstyle.com/#looks) · [Report an issue](https://github.com/codeaurdaniyal/wordpress-image-bookmarks/issues)

## See it in use

The Trending Hairstyle demo uses a custom version with a rotating lookbook and hairstyle filters. Open a photo, choose **Save look**, then use the floating bookmark to find it again. **Explore this look** takes you to its original section.

![Trending Hairstyle lookbook with filters for haircuts, braids, updos, curls and bangs](docs/gallery.jpg)

![Save look and Explore this look actions in the custom preview](docs/preview.jpg)

The standalone plugin works on individual blog posts. It uses your own WordPress media and theme, with **Remove** and **View in post** actions in the saved preview. The homepage lookbook and its filters are specific to the demo.

## Install

Requires WordPress 6.2+, PHP 7.4+ and a modern browser with native dialog support.

1. Download the ZIP above and keep it compressed.
2. In WordPress, open **Plugins → Add New Plugin → Upload Plugin**.
3. Choose the ZIP, click **Install Now**, then **Activate**.
4. Open a published post with a Media Library photo. Tap the bookmark in its top-right corner.
5. Visit another page and open the bottom-right gallery. Select the photo and choose **View in post** to return to it.

## Which images qualify?

The plugin adds controls to JPG, PNG, GIF, WebP and AVIF images served from the site's own WordPress uploads directory. It skips password-protected posts, avatars, emoji, hidden images, complex links and images inside buttons. External image CDNs and content added after page load are outside the current scope.

Add the CSS class `wib-skip` to an image or its containing block to exclude it. For a different bookmark color or a tall sticky header, add these rules to your theme's custom CSS.

```css
:root {
  --wib-accent: #be2344;
  --wib-scroll-offset: 96px;
}
```

## Storage and navigation

- Saves live in `localStorage` under a key scoped to the site's home path. Each entry contains an image path, label, post URL and anchor. Image files stay on the site.
- Visitors can remove items individually or clear the site's browser data. Saves are shared by people using the same browser profile. If storage fails, the gallery warns the reader and keeps changes in memory for that page.
- A post ID and attachment ID identify each image. Images without an attachment class use a hash of the file path. Repeated copies get numbered suffixes. Changing a permalink, replacing media or reordering identical copies can affect an old bookmark.
- The plugin uses vanilla JavaScript. It creates no database tables, requires no sign-in and adds no external links to your pages.

## Development

Clone the repository to include the tests. The downloadable plugin archive excludes tests and demo screenshots.

```sh
php -l wordpress-image-bookmarks.php
node --test tests/bookmarks.test.cjs
```

The Node tests use a small DOM fixture to exercise storage, removal, exact-image navigation, duplicate images and invalid entries. For a theme check, test a linked photo, a captioned image and a gallery on both a phone and desktop. Confirm that Escape closes the preview and the original links still work.

## License

[GPL-2.0-or-later](LICENSE)

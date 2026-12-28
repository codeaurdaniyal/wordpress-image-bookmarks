<?php
/**
 * Plugin Name: WordPress Image Bookmarks
 * Plugin URI: https://github.com/codeaurdaniyal/wordpress-image-bookmarks
 * Description: Give readers a private, browser-local collection of images with links back to the original post.
 * Version: 1.0.0
 * Author: Daniyal Saleem
 * Author URI: https://github.com/codeaurdaniyal
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 * Text Domain: wordpress-image-bookmarks
 */

defined( 'ABSPATH' ) || exit;

add_action( 'wp_enqueue_scripts', static function () {
    if ( is_feed() || is_embed() || is_preview() ) {
        return;
    }

    $handle = 'wordpress-image-bookmarks';
    $base   = plugin_dir_url( __FILE__ ) . 'assets/';
    wp_enqueue_style( $handle, $base . 'bookmarks.css', array(), '1.0.0' );
    wp_enqueue_script( $handle, $base . 'bookmarks.js', array(), '1.0.0', true );

    $uploads = wp_get_upload_dir();
    $config  = array(
        'home'    => home_url( '/' ),
        'uploads' => trailingslashit( $uploads['baseurl'] ),
    );

    wp_add_inline_script(
        $handle,
        'window.WIBSettings = ' . wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';',
        'before'
    );
} );

add_filter( 'the_content', static function ( $html ) {
    if ( is_admin() || is_feed() || is_embed() || is_preview() || ! is_singular( 'post' )
        || ! in_the_loop() || ! is_main_query() || get_the_ID() !== get_queried_object_id()
        || 'publish' !== get_post_status() || post_password_required() || '' !== get_post_field( 'post_password', get_the_ID() ) ) {
        return $html;
    }

    $images = new WP_HTML_Tag_Processor( $html );
    while ( $images->next_tag( 'IMG' ) ) {
        if ( $images->has_class( 'emoji' ) || $images->has_class( 'avatar' )
            || $images->has_class( 'wib-skip' ) || 'true' === $images->get_attribute( 'aria-hidden' ) ) {
            continue;
        }
        $images->set_attribute( 'data-wib-post', (string) get_the_ID() );
    }
    return $images->get_updated_html();
}, 30 );

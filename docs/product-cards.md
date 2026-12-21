# Product cards

## Recently viewed

Use the compact photo rail on Home. Each item takes 79% of a standard Home tile, rounded to 120–142 logical pixels. Keep a 13-point gap and snap by the tile width plus that gap. Leave the surrounding page visible behind the caption.

- The photograph fills a square with a 15-point corner radius. Use a centred cover crop with no padding, stretching or inset frame. Keep the cake centred in the original image. White margins embedded in an uploaded file remain part of the photograph.
- Put a white 34-point action circle inside a 48-point touch target in the lower right corner. Anchor it to the photo so wrapping text and larger fonts cannot move it.
- Show the product name on up to two lines and the current price underneath. Use “From” for variations. Keep the accessible label complete.
- Tap the photo or caption for details. The plus adds a simple product to the bag or opens required choices. The repeat arrow restores the customer's previous selection for this product after the server validates it, then opens the bag. Neither action initiates payment.
- Hide purchase actions for unavailable products. During reorder, block duplicate taps and ignore results after an account change.

## Other catalogue surfaces

Use the same centred cover crop for every product card, including Home, Shop, search, extras, My usual, bag, checkout rows and the product detail gallery. Tapping the gallery opens the complete photograph in the zoom viewer. Preserve uncropped proofs in the design studio.

## Product source for hosted tests

Admins can open **Products → WooCommerce products** in the app or **Products → WooCommerce** on the web dashboard. The switch starts off. It is available only when hosted test checkout is enabled and Odoo is disconnected. It applies to everyone using that test server.

Turning it on reads the public Cake City Store API and saves a separate snapshot. **Refresh products** imports later website changes. Existing app products keep their own prices, inventory and identifiers. If a refresh fails, the previous catalogue stays available. Turning the switch off restores the app catalogue. Refresh Shop on other devices to see the change.

The app shows product prices and delivery fees so testers can check the calculation. The final amount due is **KES 0**. No payment request or website order is sent. A bag from a different catalogue must be updated before checkout. Previous orders retain their original records.

## Review checklist

Check light and dark themes at narrow and wide phone widths. Include tall and landscape photos, a missing image, long names, large text, variable prices, sold-out products and an account switch during reorder. Verify that the action and the detail link respond independently.

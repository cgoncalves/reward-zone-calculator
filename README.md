# Reward Zone Calculator

Enter the points available to redeem. The best overall result can combine vouchers from multiple vendors, and the single-vendor options show what each vendor can give you on its own. Each result shows the voucher quantities, points used, and points left over. When combinations have the same euro value, the calculator keeps more points in your balance and then favors fewer vouchers.

The calculator assumes each denomination can be redeemed more than once. The reward catalog starts with Amazon and Mastercard. Use **Edit** to change a vendor’s voucher values and point costs, add or remove rates, or remove that vendor. Use **Add vendor** to create another vendor. Changes apply immediately and are saved in the current browser for this site.

## Local preview

Serve the directory with any static HTTP server. For example, from this directory run `python3 -m http.server 8765 --bind 127.0.0.1` and open [the calculator](http://127.0.0.1:8765/). No build step or backend is required.

## Container and deployment

Build with `podman build -t localhost/rhrp .` and preview with `podman run --rm -p 127.0.0.1:8080:8080 localhost/rhrp`.

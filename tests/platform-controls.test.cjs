const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  controls,
  el,
  renderToStaticMarkup,
  native,
} = require("./helpers/platform-controls-render.cjs");

test("platform buttons use Android ripple and iOS opacity with accessible targets and unchanged actions", () => {
  for (const platform of ["android", "ios"]) {
    const { Button, presses, colors } = controls(platform);
    let taps = 0;
    renderToStaticMarkup(
      el(Button, { label: "Pay", size: "sm", onPress: () => taps++ }),
    );
    const button = presses.at(-1);
    const rest = native.StyleSheet.flatten(button.style({ pressed: false }));
    const pressed = native.StyleSheet.flatten(button.style({ pressed: true }));
    assert.equal(rest.backgroundColor, colors.action);
    assert.equal(rest.minHeight, platform === "android" ? 48 : 44);
    assert.equal(rest.borderRadius, platform === "android" ? 20 : 12);
    assert.equal(pressed.opacity, platform === "ios" ? 0.65 : 1);
    assert.equal(!!button.android_ripple, platform === "android");
    assert.equal(rest.transform, undefined);
    button.onPress({});
    assert.equal(taps, 1);
    const busyHTML = renderToStaticMarkup(
      el(Button, { label: "Pay", loading: true, onPress: () => taps++ }),
    );
    assert.match(busyHTML, /aria-disabled="true"/);
    assert.match(busyHTML, /aria-busy="true"/);
    presses.at(-1).onPress({});
    assert.equal(taps, 1);
  }
});

test("toast keeps status readable in both themes without taking touches or using a notification badge", () => {
  for (const platform of ["android", "ios"])
    for (const dark of [false, true]) {
      const { ToastMessage } = controls(platform, dark);
      const html = renderToStaticMarkup(
        el(ToastMessage, { message: "Address saved." }),
      );
      assert.match(html, /Address saved\./);
      assert.match(html, /aria-live="polite"/);
      assert.doesNotMatch(html, /role="button"|role="dialog"/);
      if (platform === "android") {
        assert.match(html, /background-color:rgba\(50,50,50,1\.00\)/);
        assert.match(html, /border-top-left-radius:4px/);
      }
    }
});

test("platform sheets preserve dismissal, content and footer actions", () => {
  for (const platform of ["android", "ios"]) {
    const { BottomSheet, Button, presses } = controls(platform);
    let closed = 0;
    const html = renderToStaticMarkup(
      el(
        BottomSheet,
        {
          visible: true,
          title: "Delivery details",
          onClose: () => closed++,
          footer: el(Button, { label: "Save" }),
        },
        el(native.Text, null, "Delivery instructions"),
      ),
    );
    assert.match(html, /Delivery instructions/);
    assert.match(html, /Save/);
    const dismiss = presses.find(
      (props) => props.accessibilityLabel === "Dismiss Delivery details",
    );
    dismiss.onPress();
    assert.equal(closed, 1);
    assert.match(
      html,
      new RegExp(
        `border-top-left-radius:${platform === "android" ? 28 : 20}px`,
      ),
    );
  }
});

test("notifications have a solid background without glass in light and dark mode", () => {
  for (const platform of ["ios", "android"]) {
    for (const dark of [false, true]) {
      const { ToastMessage, colors } = controls(platform, dark);
      const html = renderToStaticMarkup(el(ToastMessage, { message: "Saved" }));
      assert.doesNotMatch(html, /glass-message|backdrop-filter/);
      const fill = platform === "android" ? "#323232" : colors.surfaceRaised;
      const rgb = fill
        .slice(1)
        .match(/../g)
        .map((value) => parseInt(value, 16));
      assert.ok(
        html.includes("background-color:rgba(" + rgb.join(",") + ",1.00)"),
      );
    }
  }
});

test("bag success is compact on both platforms without treating failures as a success", () => {
  for (const platform of ["ios", "android"]) {
    const { ToastMessage } = controls(platform);
    const render = (message) =>
      renderToStaticMarkup(el(ToastMessage, { message }));
    assert.match(render("Added to your bag."), />Added to bag</);
    assert.match(
      render("Cake and selected extras added to your bag."),
      />Added to bag</,
    );
    assert.match(
      render("Could not be added to your bag."),
      /Could not be added/,
    );
  }
});

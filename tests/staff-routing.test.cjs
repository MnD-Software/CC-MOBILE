require("./register.cjs");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  isStaffRole,
  staffRoles,
  staffRouteAllowed,
  staffGreeting,
} = require("../src/auth/staff-routing.ts");

test("staff keep operational workspaces and can buy cakes with verified benefits", () => {
  assert.equal(isStaffRole("customer"), false);
  assert.equal(isStaffRole(undefined), false);
  for (const role of staffRoles) {
    assert.equal(isStaffRole(role), true);
    assert.equal(staffRouteAllowed(role, "/workspace"), true);
    for (const path of [
      "/",
      "/home",
      "/shop",
      "/loyalty",
      "/cart",
      "/product/cake",
    ])
      assert.equal(staffRouteAllowed(role, path), true);
  }
});
test("department routes restrict kitchen, dispatch, riders and reporting separately", () => {
  assert.equal(staffRouteAllowed("head_chef", "/kitchen"), true);
  assert.equal(staffRouteAllowed("branch_dispatch", "/dispatch"), true);
  assert.equal(staffRouteAllowed("rider", "/rider"), true);
  assert.equal(staffRouteAllowed("rider", "/kitchen"), false);
  assert.equal(staffRouteAllowed("production", "/commerce-operations"), false);
  assert.equal(staffRouteAllowed("finance", "/commerce-operations"), true);
  assert.equal(staffRouteAllowed("finance", "/dispatch"), false);
  assert.equal(
    staffRouteAllowed("customer_service", "/campaign-studio"),
    false,
  );
});
test("workspace salutation follows morning, afternoon and evening boundaries", () => {
  assert.equal(staffGreeting(11), "Good morning");
  assert.equal(staffGreeting(12), "Good afternoon");
  assert.equal(staffGreeting(17), "Good evening");
});

test("admin can reach customer screens and management links without granting customer privileges", () => {
  for (const path of [
    "/orders",
    "/order/CC-1",
    "/checkout",
    "/account",
    "/billing-details",
    "/favourites",
    "/offers/1",
    "/legal",
    "/command-center",
    "/corporate",
  ])
    assert.equal(staffRouteAllowed("admin", path), true, path);
  for (const path of ["/command-center", "/corporate", "/kitchen", "/dispatch"])
    assert.equal(staffRouteAllowed("customer", path), false, path);
});

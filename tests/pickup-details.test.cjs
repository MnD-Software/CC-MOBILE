require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  pickupDetails,
  readableOptions,
} = require("../src/features/commerce/pickup-details.ts");
test("legacy pickup instructions give the same concise branch as a new snapshot", () => {
  const name = "Gallant Mall, Westlands",
    address =
      "Cake City, Gallant Mall, Westlands, Ground Floor Gallant Mall, Parklands Road, Nairobi, Kenya";
  const data = {
    pickup_instructions:
      "Collect from " +
      name +
      ", " +
      address +
      ", once your cake is ready. Present your order reference.",
  };
  const details = pickupDetails(data);
  assert.equal(details.name, name);
  assert.equal(
    details.address,
    "Ground Floor Gallant Mall, Parklands Road, Nairobi, Kenya",
  );
  assert.equal(details.mapQuery, name + ", " + details.address);
  assert.deepEqual(
    details,
    pickupDetails({ ...data, pickup_branch: { name, address } }),
  );
  assert.equal(
    pickupDetails({ pickup_instructions: "Please use the side door." })
      .instruction,
    "Please use the side door.",
  );
  assert.equal(pickupDetails(undefined).mapQuery, "");
});
test("order options turn catalogue slugs into readable details", () => {
  assert.deepEqual(readableOptions("10kg-serves-100"), ["10 kg", "Serves 100"]);
  assert.deepEqual(readableOptions("1.5kg (serves 15)"), [
    "1.5 kg",
    "Serves 15",
  ]);
  assert.deepEqual(readableOptions("eggless"), ["Eggless"]);
});

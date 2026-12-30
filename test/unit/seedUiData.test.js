const { spawnSync } = require("child_process");
const path = require("path");

test("seed generates and validates at least 25 records for each feature without a database", () => {
  const script = path.resolve(__dirname, "../../utils/seedUiData.js");
  const result = spawnSync(process.execPath, [script, "--dry-run"], {
    encoding: "utf8",
    env: { ...process.env, MONGODB_URI: "" },
    timeout: 15000,
  });

  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.stdout).toContain("database not modified");
  expect(result.stdout).toContain("Users (all roles): 120");
  ["SITE_MANAGER", "SENIOR", "PROCUREMENT", "SUPPLIER"].forEach((role) =>
    expect(result.stdout).toContain(`${role}: 30`),
  );
  expect(result.stdout).toContain("Suppliers: 30");
  expect(result.stdout).toContain("Products: 900");
  expect(result.stdout).toContain("Orders: 2700");
  expect(result.stdout).toContain("Delivery Advice: 2700");
  expect(result.stdout).toContain("Payments: 2700");
  expect(result.stdout).toContain("Bills: 60");
  expect(result.stdout).toContain("Terms: 60");
});

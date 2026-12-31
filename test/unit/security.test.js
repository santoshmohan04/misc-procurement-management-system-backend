const { spawnSync } = require("child_process");
const path = require("path");

const run = (script) => {
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script],
    {
      cwd: path.resolve(__dirname, "../.."),
      encoding: "utf8",
    },
  );
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
};

test("manager payment queries and mutations are scoped to authenticated ownership", () =>
  run(`
  import assert from 'node:assert/strict';
  import { managerPaymentFilter, paymentFilter } from './utils/paymentAccess.js';
  import { Payment } from './models/index.js';
  import { getPaymentByManagerId, getPaymentById, updatePayment, deletePayment } from './repository/payment.repository.js';
  const manager = { _id: 'm1', role: 'SITE_MANAGER' };
  assert.deepEqual(managerPaymentFilter(manager._id), { managerID: 'm1' });
  assert.deepEqual(paymentFilter(manager, 'p1'), { managerID: 'm1', _id: 'p1' });
  assert.deepEqual(paymentFilter({ role: 'ADMIN' }), {});
  assert.equal(paymentFilter({ role: 'SUPPLIER' }), null);
  let filter;
  const query = (value) => { filter = value; return Promise.resolve([]); };
  Payment.find = query; Payment.findOne = query; Payment.findOneAndUpdate = (value) => query(value); Payment.findOneAndDelete = query;
  await getPaymentByManagerId(manager._id); assert.deepEqual(filter, { managerID: 'm1' });
  await getPaymentById(paymentFilter(manager, 'p1')); assert.deepEqual(filter, { managerID: 'm1', _id: 'p1' });
  await updatePayment(paymentFilter(manager, 'p1'), {}); assert.deepEqual(filter, { managerID: 'm1', _id: 'p1' });
  await deletePayment(paymentFilter(manager, 'p1')); assert.deepEqual(filter, { managerID: 'm1', _id: 'p1' });
`));

test("order population excludes password and refresh tokens from manager and supplier", () =>
  run(`
  import assert from 'node:assert/strict';
  import { publicOrderPopulation } from './utils/publicPopulation.js';
  import { Order } from './models/index.js';
  import { getNewOrdersForManager, getNewOrdersForSupplier, getNewOrder } from './repository/delivery.repository.js';
  let selections = [];
  const chain = { populate(value) { selections.push(value); return this; }, then(resolve) { return Promise.resolve([]).then(resolve); } };
  Order.find = () => chain; Order.findById = () => chain;
  await getNewOrdersForManager('m'); await getNewOrdersForSupplier('s'); await getNewOrder('o');
  assert.equal(selections.length, 3);
  for (const selection of selections) assert.deepEqual(selection, publicOrderPopulation);
  assert.equal(publicOrderPopulation[0].select, '_id name');
  assert.equal(publicOrderPopulation[1].select, '_id name company');
`));

test("user list and authentication projection exclude credentials", () =>
  run(`
  import assert from 'node:assert/strict';
  import { User } from './models/index.js';
  import { getUser, getUsers } from './repository/user.repository.js';
  let selections = [];
  const chain = { select(value) { selections.push(value); return this; }, then(resolve) { return Promise.resolve([]).then(resolve); } };
  User.find = () => chain; User.findOne = () => chain;
  await getUser({ _id: 'm' }); await getUsers();
  assert.equal(selections[0], '-password -refreshToken');
  assert.equal(selections[1], '_id name nic email mobile department role siteName supplier');
`));

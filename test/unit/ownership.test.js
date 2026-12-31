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

test("order ownership and field authorization rejects foreign and privilege-changing updates", () =>
  run(`
import assert from 'node:assert/strict';
import { orderAccess, orderFields, canMutateOrder } from './utils/ownership.js';
const manager={_id:'m',role:'SITE_MANAGER'}, foreign={_id:'f',role:'SITE_MANAGER'}, supplier={supplier:'s',role:'SUPPLIER'}, reviewer={role:'SENIOR'};
const record={manager:'m',supplier:'s'};
assert.equal(orderAccess(record,manager),record); assert.equal(orderAccess(record,supplier),record); assert.equal(orderAccess(record,reviewer),record);
assert.throws(()=>orderAccess(record,foreign),e=>e.status===403);
assert.throws(()=>canMutateOrder(record,foreign),e=>e.status===403);
assert.throws(()=>orderFields(manager,{approval:'APPROVED'}),e=>e.status===400);
assert.throws(()=>orderFields(supplier,{approval:'APPROVED'}),e=>e.status===400);
assert.throws(()=>orderFields(supplier,{items:[{'$set':{available:'DELIVERED'}}]}),e=>e.status===400);
assert.deepEqual(orderFields(supplier,{items:[{productId:'p',available:'DELIVERED',deliveredQuantity:2}]}),{items:[{productId:'p',available:'DELIVERED',deliveredQuantity:2}]});
assert.deepEqual(orderFields(reviewer,{approval:'APPROVED'}),{approval:'APPROVED'});
`));

test("payment rejects ownership reassignment and Mongo operators while allowing ordinary fields", () =>
  run(`
import assert from 'node:assert/strict';
import { updatePaymentService } from './services/payment.service.js';
const user={_id:'m',role:'SITE_MANAGER'};
for (const data of [{managerID:'foreign'},{$set:{managerID:'foreign'}},{'managerID.value':'foreign'},{paymentStatus:'ok','$unset':{managerID:1}}]) await assert.rejects(updatePaymentService('p',data,user),e=>e.status===400);
`));

test("order contract validates supplier/product association and computes complete totals", () =>
  run(`
import assert from 'node:assert/strict';
import { Supplier, Product } from './models/index.js';
import { validateOrder, mergeDeliveryItems } from './utils/orderContract.js';
Supplier.findById=async(id)=>id==='111111111111111111111111'?{_id:id}:null;
Product.findById=async(id)=>id==='222222222222222222222222'?{_id:id,supplierID:'111111111111111111111111'}:null;
const order={supplier:'111111111111111111111111',customerName:'QA',requiredDate:'2027-01-10',items:[{productId:'222222222222222222222222',name:'Item',qty:2,price:3}]};
const saved=await validateOrder(order); assert.equal(saved.totalAmount,6); assert.deepEqual(saved.items,[{productId:'222222222222222222222222',name:'Item',qty:2,price:3}]);
await assert.rejects(validateOrder({...order,items:[{...order.items[0],qty:-1}]}),e=>e.status===400);
await assert.rejects(validateOrder({...order,items:[{...order.items[0],price:-1}]}),e=>e.status===400);
await assert.rejects(validateOrder({...order,totalAmount:99}),e=>e.status===400);
await assert.rejects(validateOrder({...order,supplier:'333333333333333333333333'}),e=>e.status===404);
await assert.rejects(validateOrder({...order,items:[{...order.items[0],productId:'333333333333333333333333'}]}),e=>e.status===404);
assert.deepEqual(mergeDeliveryItems({items:[{productId:'p',name:'Item',qty:2,price:3}]},[{productId:'p',available:'DELIVERED',deliveredQuantity:2}]),[{productId:'p',name:'Item',qty:2,price:3,available:'DELIVERED',deliveredQuantity:2}]);
assert.throws(()=>mergeDeliveryItems({items:[{productId:'p',qty:2}]},[{productId:'p',deliveredQuantity:3}]),e=>e.status===400);
`));

test("refresh rotates stored tokens and logout invalidates them", () =>
  run(`
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { User } from './models/index.js';
import { refreshTokenSrv, logoutSrv } from './services/user.service.js';
process.env.JWT_SECRET='qa-access';process.env.JWT_REFRESH_SECRET='qa-refresh';
const user={_id:'111111111111111111111111',email:'qa@example.com',refreshToken:null};
user.refreshToken=jwt.sign({_id:user._id},process.env.JWT_REFRESH_SECRET,{expiresIn:'1h'});
const old=user.refreshToken;
User.findOne=(filter)=>filter.email?Promise.resolve(user):{select:()=>Promise.resolve(user)};
User.findByIdAndUpdate=(id,data)=>{Object.assign(user,data);return Promise.resolve(user)};
const refreshed=await refreshTokenSrv(old);assert.ok(refreshed.token);assert.notEqual(refreshed.refreshToken,old);
await assert.rejects(refreshTokenSrv(old),e=>e.status===401);
await logoutSrv(user._id);assert.equal(user.refreshToken,null);
await assert.rejects(refreshTokenSrv(refreshed.refreshToken),e=>e.status===401);
`));

test("real Express routes enforce role and ownership and never expose foreign products/advice", () =>
  run(`
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { User, Order, Product, DeliveryAdvice } from './models/index.js';
import routes from './routes/index.js';
import { validationHandler } from './utils/validation.js';
process.env.JWT_SECRET='qa-test-only';
const manager={_id:'111111111111111111111111',role:'SITE_MANAGER'};
const foreign={_id:'222222222222222222222222',role:'SITE_MANAGER'};
const supplier={_id:'333333333333333333333333',role:'SUPPLIER',supplier:'444444444444444444444444'};
const reviewer={_id:'555555555555555555555555',role:'SENIOR'};
const users={[manager._id]:manager,[foreign._id]:foreign,[supplier._id]:supplier,[reviewer._id]:reviewer};
User.findOne=(filter)=>({select:()=>Promise.resolve(users[filter._id]||null)});
const record={_id:'666666666666666666666666',manager:manager._id,supplier:supplier.supplier,items:[{productId:'p',qty:2,name:'Item',price:3}]};
const chain=(value)=>({populate(){return this},then(resolve,reject){return Promise.resolve(value).then(resolve,reject)}});
Order.findById=(id)=>chain(id===record._id?record:null);
Order.find=(filter)=>chain([{...record,scope:filter}]);
Order.findByIdAndUpdate=(id,data)=>Promise.resolve({...record,...data.$set});
Order.findByIdAndDelete=()=>Promise.resolve(record);
Product.find=(filter)=>Promise.resolve([{scope:filter}]);
Product.findOneAndUpdate=(filter)=>Promise.resolve(filter.supplierID===supplier.supplier?{ok:true}:null);
Product.findOneAndDelete=(filter)=>Promise.resolve(filter.supplierID===supplier.supplier?{ok:true}:null);
DeliveryAdvice.find=(filter)=>Promise.resolve([{scope:filter}]);
DeliveryAdvice.findOneAndUpdate=(filter)=>Promise.resolve(filter.supplierID===supplier.supplier?{ok:true}:null);
DeliveryAdvice.findOneAndDelete=(filter)=>Promise.resolve(filter.supplierID===supplier.supplier?{ok:true}:null);
const app=express();app.use(express.json());app.use('/api',routes);app.use(validationHandler);
const token=(u)=>jwt.sign({_id:u._id},process.env.JWT_SECRET);
const call=(method,path,u,body)=>{let q=request(app)[method]('/api'+path);if(u)q=q.set('Authorization','Bearer '+token(u));if(body)q=q.send(body);return q;};
assert.equal((await call('get','/orderNew/single/'+record._id,manager)).status,200);
assert.equal((await call('get','/orderNew/single/'+record._id,foreign)).status,403);
assert.equal((await call('put','/orderNew/'+record._id,foreign,{status:'PLACED'})).status,403);
assert.equal((await call('delete','/orderNew/'+record._id,foreign)).status,403);
assert.equal((await call('put','/orderNew/'+record._id,supplier,{approval:'APPROVED'})).status,400);
assert.equal((await call('put','/orderNew/'+record._id,supplier,{items:[{productId:'p',available:'DELIVERED'}]})).status,200);
assert.equal((await call('put','/orderNew/'+record._id,reviewer,{approval:'APPROVED'})).status,200);
assert.equal((await call('get','/order/'+record._id,foreign)).status,403);
assert.equal((await call('get','/product/',supplier)).body.data[0].scope.supplierID,supplier.supplier);
assert.equal((await call('put','/product/'+record._id,foreign,{price:2})).status,403);
assert.equal((await call('put','/product/'+record._id,supplier,{price:2})).status,200);
assert.equal((await call('get','/deliveryAdvice/',supplier)).body.data[0].scope.supplierID,supplier.supplier);
assert.equal((await call('put','/deliveryAdvice/'+record._id,foreign,{description:'x'})).status,404);
assert.equal((await call('put','/deliveryAdvice/'+record._id,supplier,{description:'x'})).status,200);
assert.equal((await call('put','/deliveryAdvice/'+record._id,supplier,{managerID:'foreign'})).status,400);
assert.equal((await call('delete','/deliveryAdvice/'+record._id,supplier)).status,200);
assert.equal((await call('post','/supplier/',manager,{name:'QA',mobile:'0123456789',email:'qa@example.com',company:'QA',address:'QA'})).status,403);
assert.equal((await call('delete','/supplier/'+record._id,manager)).status,403);
assert.equal((await call('post','/payment/',supplier,{paymentName:'QA'})).status,403);
assert.equal((await call('get','/orderNew/single/not-an-id',manager)).status,400);
const invalid=await call('post','/user/login',null,{email:'invalid',password:''});
assert.equal(invalid.status,400);assert.equal(invalid.body.message,'Validation failed');
const signup={name:'QA User',nic:'1234567890',email:'qa@example.com',mobile:'0123456789',department:'MANAGEMENT',password:'Password123',role:'SENIOR'};
assert.equal((await call('post','/user/',null,signup)).status,403);
assert.equal((await call('post','/user/',null,{...signup,role:'PROCUREMENT'})).status,403);
`));

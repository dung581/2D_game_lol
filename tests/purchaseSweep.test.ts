import assert from 'node:assert/strict';
import {test} from 'node:test';
import {purchaseSweepAngle,PURCHASE_SWEEP_MS} from '../src/components/ShopTradeTabs';
test('purchase visual sweeps clockwise from twelve o’clock and reaches empty at exactly 250ms',()=>{
 assert.equal(PURCHASE_SWEEP_MS,250);
 assert.equal(purchaseSweepAngle(100,100),360);
 assert.equal(purchaseSweepAngle(100,225),180);
 assert.equal(purchaseSweepAngle(100,350),0);
 assert.equal(purchaseSweepAngle(100,500),0);
 assert.equal(purchaseSweepAngle(100,99),360);
});

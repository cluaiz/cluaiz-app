import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iconsThatFit } from '../src/components/layout/railFit';

test('app icons fill the free height of the rail, and the last place goes to the dots when some are left', () => {
    assert.equal(iconsThatFit(44, 1), 1, 'one place for one app');
    assert.equal(iconsThatFit(44, 2), 0, 'one place for two apps: only the dots');
    assert.equal(iconsThatFit(8 + 44 * 3 - 8, 3), 3);
    assert.equal(iconsThatFit(8 + 44 * 3 - 9, 3), 1);
    assert.equal(iconsThatFit(0, 1), 1);
    assert.equal(iconsThatFit(400, 100), 8);
});

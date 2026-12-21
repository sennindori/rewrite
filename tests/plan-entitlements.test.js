load('src/lib/safe-storage.js');
load('src/lib/plan-entitlements.js');

test('PlanEntitlements: defaults to Free plan with 1 my-tab limit', function () {
  var state = PlanEntitlements.createDefaultPlanState();
  assert.equal(state.planId, 'free');
  assert.equal(PlanEntitlements.getMaxMyTabs(state), 1);

  var check = PlanEntitlements.canAddMyTab(1, state);
  assert.equal(check.allowed, false);
  assert.equal(check.maxMyTabs, 1);
  assert.equal(check.requiresUpgrade, true);
  assert.equal(check.reachedHardLimit, false);
});

test('PlanEntitlements: supports Pro plan (10 tabs) and add-on extraTabs packs', function () {
  var proState = { planId: 'pro', extraTabs: 0 };
  assert.equal(PlanEntitlements.getMaxMyTabs(proState), 10);
  var proCheck = PlanEntitlements.canAddMyTab(1, proState);
  assert.equal(proCheck.allowed, true);
  assert.equal(proCheck.remaining, 9);

  var packState = { planId: 'free', extraTabs: 2 };
  assert.equal(PlanEntitlements.getMaxMyTabs(packState), 3);
  assert.equal(PlanEntitlements.canAddMyTab(2, packState).allowed, true);
  assert.equal(PlanEntitlements.canAddMyTab(3, packState).requiresUpgrade, true);

  // Hard cap at 10
  assert.equal(PlanEntitlements.getMaxMyTabs({ planId: 'pro', extraTabs: 5 }), 10);
});

test('PlanEntitlements: persists and sanitizes plan state via SafeStorage', function () {
  var store = SafeStorage.createRaw(null);
  assert.equal(PlanEntitlements.loadPlanState(store).planId, 'free');

  PlanEntitlements.savePlanState(store, { planId: 'free', extraTabs: 3 });
  var loaded = PlanEntitlements.loadPlanState(store);
  assert.equal(loaded.planId, 'free');
  assert.equal(loaded.extraTabs, 3);
  assert.equal(PlanEntitlements.getMaxMyTabs(loaded), 4);
});

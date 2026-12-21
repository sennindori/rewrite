(function (root) {
  'use strict';

  var STORAGE_KEY = 'ht_plan_state_v1';
  var HARD_MAX_MY_TABS = 10;
  var HARD_MAX_PERSONAS = 10;

  var PLANS = {
    free: {
      id: 'free',
      label: 'Free',
      displayName: '無料プラン',
      baseMyTabs: 1,
      basePersonas: 1
    },
    pro: {
      id: 'pro',
      label: 'Pro',
      displayName: 'Proプラン',
      baseMyTabs: 10,
      basePersonas: 10
    }
  };

  function createDefaultPlanState() {
    return {
      planId: 'free',
      extraTabs: 0,
      extraPersonas: 0
    };
  }

  function sanitizePlanState(raw) {
    if (!raw || typeof raw !== 'object') {
      return createDefaultPlanState();
    }
    var planId = raw.planId === 'pro' ? 'pro' : 'free';
    var extra = parseInt(raw.extraTabs, 10);
    if (!Number.isFinite(extra) || extra < 0) extra = 0;
    if (extra > HARD_MAX_MY_TABS) extra = HARD_MAX_MY_TABS;
    var extraPersonas = parseInt(raw.extraPersonas, 10);
    if (!Number.isFinite(extraPersonas) || extraPersonas < 0) extraPersonas = 0;
    if (extraPersonas > HARD_MAX_PERSONAS) extraPersonas = HARD_MAX_PERSONAS;
    return {
      planId: planId,
      extraTabs: extra,
      extraPersonas: extraPersonas
    };
  }

  function getPlanConfig(planId) {
    return PLANS[planId] || PLANS.free;
  }

  function getMaxMyTabs(planState) {
    var safe = sanitizePlanState(planState);
    var cfg = getPlanConfig(safe.planId);
    return Math.min(HARD_MAX_MY_TABS, cfg.baseMyTabs + safe.extraTabs);
  }

  function canAddMyTab(currentMyTabCount, planState) {
    var count = Math.max(0, parseInt(currentMyTabCount, 10) || 0);
    var maxTabs = getMaxMyTabs(planState);
    var allowed = count < maxTabs;
    return {
      allowed: allowed,
      current: count,
      maxMyTabs: maxTabs,
      remaining: Math.max(0, maxTabs - count),
      requiresUpgrade: !allowed && maxTabs < HARD_MAX_MY_TABS,
      reachedHardLimit: count >= HARD_MAX_MY_TABS
    };
  }

  function getMaxPersonas(planState) {
    var safe = sanitizePlanState(planState);
    var cfg = getPlanConfig(safe.planId);
    return Math.min(HARD_MAX_PERSONAS, cfg.basePersonas + safe.extraPersonas);
  }

  function canAddPersona(currentPersonaCount, planState) {
    var count = Math.max(0, parseInt(currentPersonaCount, 10) || 0);
    var maxPersonas = getMaxPersonas(planState);
    var allowed = count < maxPersonas;
    return {
      allowed: allowed,
      current: count,
      maxPersonas: maxPersonas,
      remaining: Math.max(0, maxPersonas - count),
      requiresUpgrade: !allowed && maxPersonas < HARD_MAX_PERSONAS,
      reachedHardLimit: count >= HARD_MAX_PERSONAS
    };
  }

  function loadPlanState(storage) {
    if (!storage) return createDefaultPlanState();
    return sanitizePlanState(storage.get(STORAGE_KEY, null));
  }

  function savePlanState(storage, planState) {
    var safe = sanitizePlanState(planState);
    if (storage) {
      storage.set(STORAGE_KEY, safe);
    }
    return safe;
  }

  root.PlanEntitlements = {
    STORAGE_KEY: STORAGE_KEY,
    HARD_MAX_MY_TABS: HARD_MAX_MY_TABS,
    HARD_MAX_PERSONAS: HARD_MAX_PERSONAS,
    PLANS: PLANS,
    createDefaultPlanState: createDefaultPlanState,
    sanitizePlanState: sanitizePlanState,
    getPlanConfig: getPlanConfig,
    getMaxMyTabs: getMaxMyTabs,
    canAddMyTab: canAddMyTab,
    getMaxPersonas: getMaxPersonas,
    canAddPersona: canAddPersona,
    loadPlanState: loadPlanState,
    savePlanState: savePlanState
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

// Centralized Ad System — each feature independently toggleable, never interrupts active match
export const AdManager = {
  enabled: false, // Production AdMob IDs bağlandığında aktif edilir
  features: {
    interstitial: false,
    rewarded: false,
    rewardedInterstitial: false,
    matchRewardBoost: false,
    knockoutRetry: false,
    extraTraining: false,
    specialCrate: false,
    trialEquipment: false,
    trialSkill: false,
    questRefresh: false
  },

  isFeatureActive(featureName) {
    return this.enabled && Boolean(this.features[featureName]);
  },

  async showRewarded(featureName, onReward) {
    if (!this.isFeatureActive(featureName)) {
      if (typeof onReward === 'function') onReward({ rewarded: false, reason: 'disabled' });
      return false;
    }
    // Capacitor AdMob bridge hook
    if (typeof onReward === 'function') onReward({ rewarded: true });
    return true;
  },

  async showInterstitialBetweenScreens() {
    if (!this.isFeatureActive('interstitial')) return false;
    return true;
  }
};

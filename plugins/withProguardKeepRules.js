const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# POCKETMOOD_KEEP_RULES';
const RULES = `
${MARKER}
# WorkManager (pulled in by expo-background-task) builds its Room database via reflection.
# Without this R8 strips WorkDatabase_Impl.<init> and the app crashes at startup in release.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class androidx.work.impl.** { *; }
`;

/** Appends R8/ProGuard keep rules to android/app/proguard-rules.pro (idempotent). */
module.exports = function withProguardKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!current.includes(MARKER)) {
        fs.writeFileSync(file, current + RULES);
      }
      return cfg;
    },
  ]);
};

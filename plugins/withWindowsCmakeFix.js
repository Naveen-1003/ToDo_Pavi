const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * Sets Gradle memory/ABI limits and redirects :app CMake staging to D:/b/p on Windows
 * to prevent 260-char MAX_PATH failures without moving Kotlin inline module paths.
 */
module.exports = function withWindowsCmakeFix(config) {
  config = withGradleProperties(config, (cfg) => {
    const upsert = (key, value) => {
      const idx = cfg.modResults.findIndex((item) => item.type === 'property' && item.key === key);
      if (idx >= 0) {
        cfg.modResults[idx].value = value;
      } else {
        cfg.modResults.push({ type: 'property', key, value });
      }
    };
    upsert('org.gradle.jvmargs', '-Xmx2048m -XX:MaxMetaspaceSize=768m');
    upsert('org.gradle.workers.max', '2');
    upsert('reactNativeArchitectures', 'arm64-v8a,x86_64');
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    const marker = '// POCKETMOOD_CMAKE_SHORT_PATH';
    if (!cfg.modResults.contents.includes(marker) && process.platform === 'win32') {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        "    namespace 'com.naveen.pocketmood'",
        `    namespace 'com.naveen.pocketmood'
    ${marker}
    defaultConfig {
        externalNativeBuild {
            cmake {
                arguments "-DCMAKE_OBJECT_PATH_MAX=90"
            }
        }
    }
    externalNativeBuild {
        cmake {
            buildStagingDirectory = file("D:/b")
        }
    }`
      );
    }
    return cfg;
  });

  return config;
};

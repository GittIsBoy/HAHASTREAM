import { readFileSync, writeFileSync } from 'node:fs';

const buildFile = 'src-tauri/gen/android/app/build.gradle.kts';
let contents = readFileSync(buildFile, 'utf8');

function replaceOnce(source, pattern, replacement, description) {
  const globalPattern = new RegExp(pattern.source, `${pattern.flags}g`);
  const matchCount = [...source.matchAll(globalPattern)].length;
  if (matchCount !== 1) {
    throw new Error(`Expected exactly one ${description} in ${buildFile}.`);
  }
  return source.replace(pattern, replacement);
}

if (contents.includes('create("release")')) {
  throw new Error(`Release signing is already configured in ${buildFile}.`);
}

contents = replaceOnce(
  contents,
  /^    buildTypes \{\r?\n/m,
  `    signingConfigs {
        create("release") {
            val keystorePropertiesFile = rootProject.file("keystore.properties")
            val keystoreProperties = Properties()
            if (!keystorePropertiesFile.exists()) {
                throw GradleException("Android signing properties are missing.")
            }
            keystorePropertiesFile.inputStream().use { keystoreProperties.load(it) }
            keyAlias = keystoreProperties["keyAlias"] as String
            keyPassword = keystoreProperties["keyPassword"] as String
            storePassword = keystoreProperties["storePassword"] as String
            storeFile = file(keystoreProperties["storeFile"] as String)
        }
    }

    buildTypes {
`,
  'buildTypes block',
);
contents = replaceOnce(
  contents,
  /^        getByName\("release"\) \{\r?\n/m,
  '        getByName("release") {\n            signingConfig = signingConfigs.getByName("release")\n',
  'release build type',
);

writeFileSync(buildFile, contents);

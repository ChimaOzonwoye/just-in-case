import java.util.Properties

plugins {
    id("com.android.application") version "9.5.3"
}

// The signing key stays out of the repository. Without it, the build still
// works and is signed with the computer's own test key.
val key = Properties().apply {
    rootProject.file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use(::load)
}

android {
    namespace = "io.github.chimaozonwoye.justincase"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.chimaozonwoye.justincase"
        minSdk = 29
        targetSdk = 36
        versionCode = 3
        versionName = "0.2.0"
    }

    signingConfigs {
        if (!key.isEmpty) create("own") {
            storeFile = file(key.getProperty("file"))
            storePassword = key.getProperty("password")
            keyAlias = key.getProperty("alias")
            keyPassword = key.getProperty("password")
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("own") ?: signingConfigs.getByName("debug")
        }
    }

    testOptions.unitTests.isIncludeAndroidResources = true
}

// The screens are the web app. Run "npm run build" in the folder above first.
abstract class CopyWeb : DefaultTask() {
    @get:InputDirectory
    abstract val site: DirectoryProperty

    @get:OutputDirectory
    abstract val output: DirectoryProperty

    @TaskAction
    fun copy() {
        val target = output.get().asFile
        target.deleteRecursively()
        site.get().asFile.copyRecursively(target.resolve("web"))
        // These only make sense on the website.
        listOf("sw.js", "just-in-case.apk", "get-android.svg", "open-on-phone.svg").forEach { target.resolve("web/$it").delete() }
    }
}

val copyWeb = tasks.register<CopyWeb>("copyWeb") {
    site = rootProject.file("../dist")
}

androidComponents.onVariants { variant ->
    variant.sources.assets?.addGeneratedSourceDirectory(copyWeb, CopyWeb::output)
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18")
}

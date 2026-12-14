param(
    [Parameter(Mandatory=$true)][string]$ApiOrigin,
    [string]$Python = 'python',
    [string]$JavaHome = $env:JAVA_HOME,
    [string]$AndroidSdk = $env:ANDROID_HOME,
    [string]$GoogleServicesJson
)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$uri=[Uri]$ApiOrigin
if($uri.Scheme -ne 'https' -or $uri.UserInfo -or $uri.AbsolutePath -ne '/' -or $uri.Query -or $uri.Fragment){throw 'Use an approved, handset-reachable HTTPS API origin only.'}
if(-not $JavaHome -or -not(Test-Path -LiteralPath "$JavaHome/bin/javac.exe")){throw 'Set JAVA_HOME to your JDK 21 installation.'}
if(-not(Test-Path -LiteralPath "$JavaHome/release") -or (Get-Content -LiteralPath "$JavaHome/release" -Raw) -notmatch 'JAVA_VERSION="21(?:\.|\")'){throw 'This Android build requires JDK 21; set JAVA_HOME accordingly.'}
if(-not $AndroidSdk){$AndroidSdk=Join-Path $env:LOCALAPPDATA 'Android/Sdk'}
if(-not(Test-Path -LiteralPath $AndroidSdk)){throw 'Set ANDROID_HOME to your Android SDK directory.'}
$build=[IO.Path]::GetFullPath((Join-Path $root '.backups/mobile-native-check'))
$allowed=[IO.Path]::GetFullPath((Join-Path $root '.backups'))+[IO.Path]::DirectorySeparatorChar
if(-not $build.StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase)){throw 'Unexpected generated build path'}
function Run([string]$exe,[string[]]$arguments){
    & $exe @arguments
    if($LASTEXITCODE -ne 0){throw "$exe failed with exit code $LASTEXITCODE"}
}
$old=@{JAVA_HOME=$env:JAVA_HOME;ANDROID_HOME=$env:ANDROID_HOME;VITE_API_URL=$env:VITE_API_URL;VITE_NATIVE_APP=$env:VITE_NATIVE_APP}
try{
    $env:JAVA_HOME=$JavaHome;$env:ANDROID_HOME=$AndroidSdk;$env:VITE_API_URL=$ApiOrigin.TrimEnd('/');$env:VITE_NATIVE_APP='true'
    New-Item -ItemType Directory -Path $build -Force | Out-Null
    Push-Location "$root/web"
    try{Run 'npm.cmd' @('ci');Run 'npm.cmd' @('run','build','--','--outDir',"$build/dist",'--emptyOutDir')}finally{Pop-Location}
    foreach($name in @('package.json','package-lock.json','capacitor.config.json')){Copy-Item -LiteralPath "$root/native-app/$name" -Destination $build -Force}
    Push-Location $build
    try{
        Run 'npm.cmd' @('ci')
        if(-not(Test-Path -LiteralPath "$build/android")){Run 'npx.cmd' @('--no-install','cap','add','android')}
        if ($GoogleServicesJson) {
            $firebase = Get-Content -LiteralPath $GoogleServicesJson -Raw | ConvertFrom-Json
            $packages = @($firebase.client | ForEach-Object { $_.client_info.android_client_info.package_name })
            $appId = (Get-Content -LiteralPath "$root/native-app/capacitor.config.json" -Raw | ConvertFrom-Json).appId
            if (-not $firebase.project_info.project_id -or $appId -notin $packages) { throw 'Firebase configuration must include the GAINT Android application ID.' }
            Copy-Item -LiteralPath $GoogleServicesJson -Destination "$build/android/app/google-services.json" -Force
        } elseif (-not (Test-Path -LiteralPath "$build/android/app/google-services.json")) {
            Write-Warning 'Firebase configuration is absent: APK build cannot verify push delivery. Supply -GoogleServicesJson for push acceptance.'
        }
        Run $Python @("$root/scripts/android-release-config.py",$build,"$root/native-app/release.json")
        Run $Python @("$root/scripts/android-background-config.py",$build,$env:VITE_API_URL)
        Run $Python @("$root/scripts/android-assets.py","$build/android/app/src/main/res","$root/mobile/assets/icon.png","$root/mobile/assets/adaptive-icon.png")
        $javaDir="$build/android/app/src/main/java/com/gaint/academy"
        New-Item -ItemType Directory -Path $javaDir -Force | Out-Null
        Get-ChildItem "$root/native-poc/android" -Filter '*.java' | ForEach-Object{Copy-Item -LiteralPath $_.FullName -Destination $javaDir -Force}
        $gradle="$build/android/app/build.gradle"
        if(-not((Get-Content -LiteralPath $gradle -Raw).Contains('com.razorpay:checkout:'))){Add-Content -LiteralPath $gradle -Value 'dependencies { implementation "com.razorpay:checkout:1.6.40" }'}
        if(-not((Get-Content -LiteralPath $gradle -Raw).Contains('androidx.biometric:biometric:'))){Add-Content -LiteralPath $gradle -Value 'dependencies { implementation "androidx.biometric:biometric:1.1.0" }'}
        Run 'npx.cmd' @('--no-install','cap','sync','android')
        $classes="$build/tracking-rules"
        New-Item -ItemType Directory -Path $classes -Force | Out-Null
        Run "$JavaHome/bin/javac.exe" @('-d',$classes,"$root/native-poc/android/TrackingRules.java","$root/scripts/tests/java/TrackingRulesTest.java")
        Run "$JavaHome/bin/java.exe" @('-cp',$classes,'com.gaint.academy.TrackingRulesTest')
        Run "$JavaHome/bin/javac.exe" @('-d',$classes,"$root/native-poc/android/BiometricRules.java","$root/scripts/tests/java/BiometricRulesTest.java")
        Run "$JavaHome/bin/java.exe" @('-cp',$classes,'com.gaint.academy.BiometricRulesTest')
        Push-Location android
        try{Run '.\gradlew.bat' @('assembleDebug',':app:lintDebug','--no-daemon','--max-workers=2','--console=plain')}finally{Pop-Location}
        Run "$AndroidSdk/build-tools/35.0.0/apksigner.bat" @('verify','--verbose',"$build/android/app/build/outputs/apk/debug/app-debug.apk")
        Write-Host "APK: $build/android/app/build/outputs/apk/debug/app-debug.apk"
    }finally{Pop-Location}
}finally{
    foreach($key in $old.Keys){Set-Item -Path "Env:$key" -Value $old[$key]}
}

# PowerShell 7, JDK 17, Android platform 36 and Build Tools 35+
param(
    [string]$Jdk = $env:JAVA_HOME,
    [string]$Platform = "$env:ANDROID_HOME/platforms/android-36",
    [string]$Tools = "$env:ANDROID_HOME/build-tools/35.0.0",
    [int]$VersionCode = 18
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Split-Path $PSScriptRoot)
$work = "android\build\" + [guid]::NewGuid().ToString('N')
$keys = Join-Path $PSScriptRoot '.local'
$jar = Join-Path $Platform 'android.jar'
$java = Join-Path $Jdk 'bin/java.exe'
$apk = "android\build\Capiba-1.1.$VersionCode.apk"
New-Item -ItemType Directory -Force $work, "$work/site", "$work/gen", "$work/classes", "$work/dex", $keys | Out-Null
$env:GITHUB_PAGES = $null
node node_modules/typescript/bin/tsc --noEmit
node android/empacotar.mjs "$work/site"
$aar = "android/build/onnxruntime-android-1.22.0.aar"
if (!(Test-Path $aar)) {
    Invoke-WebRequest -Uri 'https://repo.maven.apache.org/maven2/com/microsoft/onnxruntime/onnxruntime-android/1.22.0/onnxruntime-android-1.22.0.aar' -OutFile $aar
}
if ((Get-FileHash $aar).Hash -ne '04A4617A9C797CF49225595E45B5546081CB34C86AC817581141577D3B7DBFE2') { throw 'ONNX Runtime incompatível' }
[IO.Compression.ZipFile]::ExtractToDirectory((Resolve-Path $aar).Path, "$work/ort")
Copy-Item public/visao/comida.onnx,public/visao/ORT-LICENSE,public/visao/ORT-NOTICES,public/visao/MODELO.txt -Destination "$work/site"
Copy-Item -LiteralPath "$work/ort/jni" -Destination "$work/lib" -Recurse
Copy-Item -LiteralPath android/res -Destination "$work/res" -Recurse
node android/widget.mjs "$work/res/layout"
& "$Tools/aapt2.exe" compile --dir "$work/res" -o "$work/res.zip"
& "$Tools/aapt2.exe" link -o "$work/base.apk" -I $jar --manifest android/AndroidManifest.xml --java "$work/gen" --version-code $VersionCode --version-name "1.1.$VersionCode" -A "$work\site" "$work/res.zip"
$sources = (Get-ChildItem android/src,"$work/gen" -Filter '*.java' -Recurse).FullName
& "$Jdk/bin/javac.exe" -encoding UTF-8 -source 8 -target 8 -classpath "$work/ort/classes.jar" -bootclasspath "$jar;$Tools/core-lambda-stubs.jar" -d "$work/classes" @sources
& "$Jdk/bin/jar.exe" cf "$work/app.jar" -C "$work/classes" .
& $java -cp "$Tools/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $jar --output "$work/dex" "$work/app.jar" "$work/ort/classes.jar"
& "$Jdk/bin/jar.exe" uf "$work/base.apk" -C "$work/dex" classes.dex -C "$work" lib
& "$Tools/zipalign.exe" -f 4 "$work/base.apk" "$work/aligned.apk"
$key = "$keys/piloto.p12"
$pass = "$keys/senha.local"
if (!(Test-Path $key)) {
    if ($VersionCode -gt 1) { throw 'Para atualizar, restaure a chave do piloto em android/.local.' }
    [IO.File]::WriteAllText($pass,[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))
    & "$Jdk/bin/keytool.exe" -genkeypair -keystore $key -alias capiba -keyalg RSA -keysize 3072 -validity 10000 -storepass:file $pass -dname "CN=Capiba Piloto" -storetype PKCS12
}
& $java -jar "$Tools/lib/apksigner.jar" sign --ks $key --ks-pass "file:$pass" --out $apk "$work/aligned.apk"
& $java -jar "$Tools/lib/apksigner.jar" verify --verbose $apk
& "$Tools/aapt.exe" dump badging $apk | Select-String "package:|sdkVersion:|targetSdkVersion:|launchable-activity:"
Get-FileHash -Algorithm SHA256 $apk

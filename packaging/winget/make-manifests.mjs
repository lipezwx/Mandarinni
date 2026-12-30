// Writes the winget manifests for one release.
//   node packaging/winget/make-manifests.mjs dist/mandarinni-setup-3.0.1-x64.exe out/ [tag]
// The release workflow runs this and keeps the result as the "winget-manifests" artifact (packaging/README.md).
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [installer, out, tagArg] = process.argv.slice(2);
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const tag = tagArg || version, SCHEMA = '1.28.0', ID = 'lipezwx.Mandarinni', REPO = 'https://github.com/lipezwx/Mandarinni';
const sha256 = createHash('sha256').update(readFileSync(installer)).digest('hex').toUpperCase();

const file = (type, body) => `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${type}.${SCHEMA}.schema.json

PackageIdentifier: ${ID}
PackageVersion: ${version}
${body}ManifestType: ${type}
ManifestVersion: ${SCHEMA}
`;

const files = {
  [`${ID}.yaml`]: file('version', 'DefaultLocale: en-US\n'),
  [`${ID}.installer.yaml`]: file('installer', `InstallerLocale: en-US
Platform:
- Windows.Desktop
MinimumOSVersion: 10.0.17763.0
InstallerType: nullsoft
Scope: user
InstallModes:
- interactive
- silent
UpgradeBehavior: install
ProductCode: c9b2cf09-1c90-5082-840a-646349405008
Installers:
- Architecture: x64
  InstallerUrl: ${REPO}/releases/download/${tag}/${basename(installer)}
  InstallerSha256: ${sha256}
`),
  [`${ID}.locale.en-US.yaml`]: file('defaultLocale', `PackageLocale: en-US
Publisher: lipezwx
PublisherUrl: https://github.com/lipezwx
PublisherSupportUrl: ${REPO}/issues
PackageName: Mandarinni
PackageUrl: https://mandarinni.vercel.app/
License: MIT
LicenseUrl: ${REPO}/blob/main/LICENSE
ShortDescription: Pomodoro timer with a 3D mandarin buddy that keeps you company
Description: |-
  Mandarinni gives your focus sessions a face: a small, glossy 3D mandarin that works next to you. It stays calm while
  you focus, relaxes on your breaks and cheers you on in the last minute. Countdown in the tray, a mini orb that stays
  on top, global shortcuts, lofi radio and video game music. No account; the timer works offline.
Moniker: mandarinni
Tags:
- focus
- lofi
- pomodoro
- productivity
- study
- timer
ReleaseNotesUrl: ${REPO}/releases/tag/${tag}
`),
  [`${ID}.locale.pt-BR.yaml`]: file('locale', `PackageLocale: pt-BR
ShortDescription: Timer pomodoro com uma tangerina 3D que faz companhia enquanto você foca
Description: |-
  O Mandarinni dá um rosto às suas sessões de foco: uma tangerina 3D que trabalha ao seu lado. Ela fica quietinha
  enquanto você se concentra, relaxa nas pausas e torce por você no último minuto. Contagem na bandeja, modo mini sempre
  visível, atalhos globais, rádio lofi e música de videogame. Sem conta; o timer funciona offline.
`),
};

mkdirSync(out, { recursive: true });
for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text);
console.log(`${ID} ${version}: manifests in ${out}`);
